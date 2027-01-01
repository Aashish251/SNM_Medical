const bcrypt = require("bcryptjs");
const { promisePool } = require("../config/database");
const logger = require("../utils/logger");
const { sanitizeInput } = require("../utils/sanitize");
const { normalizeText, normalizePhone, normalizeEmail, PATTERNS, validators } = require("../utils/validators");
const { ConflictError, ValidationError } = require("../utils/errorHandler");

const BCRYPT_ROUNDS = 12;
const MAX_REGISTRATION_AGE = 120;

function readAvailabilityFlag(value) {
  if (value === true || value === 1 || value === "1") return true;
  if (value === false || value === 0 || value === "0") return false;
  throw new Error("Unable to verify registration details.");
}

const getAgeFromDateOfBirth = (dateOfBirth) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateOfBirth || ""));
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const isLeapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  if (month < 1 || month > 12 || day < 1 || day > daysInMonth[month - 1]) {
    return null;
  }

  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth() + 1;
  const currentDay = today.getDate();
  if (
    year > currentYear ||
    (year === currentYear && month > currentMonth) ||
    (year === currentYear && month === currentMonth && day > currentDay)
  ) {
    return null;
  }

  let age = currentYear - year;
  if (currentMonth < month || (currentMonth === month && currentDay < day)) age--;

  return age <= MAX_REGISTRATION_AGE ? age : null;
};

const TITLES = new Set(["Mr", "Mrs", "Ms", "Dr", "CA", "Sir", "Eng", "Adv", "Miss", "Prof"]);
const SELECTIONS = {
  stateId: "State",
  cityId: "City",
  qualificationId: "Qualification",
  departmentId: "Department",
  availableDayId: "Available days",
  shiftTimeId: "Preferred shift time",
};

const normalizeGender = (gender) => {
  if (typeof gender !== "number" && typeof gender !== "string") return null;
  switch (String(gender).toLowerCase()) {
    case "male": case "1": return 1;
    case "female": case "2": return 2;
    case "other": case "3": return 3;
    default: return null;
  }
};

/**
 * Checks existing registration by email or mobile number
 */
const findExistingUser = async ({ email = "", mobileNo = "" } = {}) => {
  const cleanEmail = normalizeEmail(email || "");
  const cleanMobile = normalizePhone(mobileNo || "");

  if (!cleanEmail && !cleanMobile) {
    return { emailExists: false, mobileExists: false, available: true };
  }

  // Older registrations can have an unset deletion flag and formatted contact details.
  const [rows] = await promisePool.execute(
    `SELECT
      EXISTS (
        SELECT 1 FROM registration_tbl
        WHERE (is_deleted = 0 OR is_deleted IS NULL) AND ? <> ''
          AND LOWER(TRIM(REPLACE(REPLACE(REPLACE(email, CHAR(9), ' '), CHAR(10), ' '), CHAR(13), ' '))) = ?
      ) AS email_exists,
      EXISTS (
        SELECT 1 FROM registration_tbl
        WHERE (is_deleted = 0 OR is_deleted IS NULL) AND ? <> ''
          AND REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(TRIM(mobile_no),
            ' ', ''), '-', ''), '(', ''), ')', ''), CHAR(9), '') IN (?, ?, ?, ?)
      ) AS mobile_exists`,
    [cleanEmail, cleanEmail, cleanMobile, cleanMobile, `+91${cleanMobile}`, `91${cleanMobile}`, `0${cleanMobile}`]
  );

  const emailExists = readAvailabilityFlag(rows[0]?.email_exists);
  const mobileExists = readAvailabilityFlag(rows[0]?.mobile_exists);

  return {
    emailExists,
    mobileExists,
    available: !emailExists && !mobileExists,
  };
};

/**
 * Builds the parameter array for sp_save_user_profile
 */
const buildUserProfileParams = ({ data, filePaths, hashedPassword, loginId, genderValue }) => [
  "insert",
  0,
  "ms",
  loginId,
  data.title,
  data.fullName,
  data.email,
  hashedPassword,
  data.mobileNo,
  data.dateOfBirth,
  genderValue,
  data.address || "",
  Number(data.stateId),
  Number(data.cityId),
  Number(data.qualificationId),
  Number(data.departmentId),
  Number(data.availableDayId),
  Number(data.shiftTimeId),
  filePaths.profileImagePath || "",
  filePaths.certificatePath || "",
  0,
  0,
  0,
  data.remark || "", // p_remark is supplied only by the authenticated admin route
  parseFloat(data.experience) || 0,
  data.lastSewa || "",
  data.recommendedBy || "",
  data.samagamHeldIn || "",
  0,  // placeholder required by stored procedure
  data.favoriteFood || "",
  data.childhoodNickname || "",
  data.motherMaidenName || "",
  data.hobbies || "",
  0,
];

/**
 * Validates user data before persisting
 */
const validateUserData = (data) => {
  const { fullName, email, password, confirmPassword, mobileNo, dateOfBirth } = data;

  // Required fields must be non-empty and not whitespace-only
  const requiredFields = [
    { label: "Title", value: data.title },
    { label: "Full name", value: fullName },
    { label: "Address", value: data.address },
    { label: "Email", value: email },
    { label: "Password", value: password },
    { label: "Confirm password", value: confirmPassword },
    { label: "Mobile number", value: mobileNo },
    { label: "Date of birth", value: dateOfBirth },
  ];
  for (const { label, value } of requiredFields) {
    if (value === undefined || value === null || typeof value !== "string" || value.trim().length === 0) {
      throw new ValidationError(`${label} is required`);
    }
  }

  if (!TITLES.has(data.title)) throw new ValidationError("Select a valid title");
  if (!normalizeGender(data.gender)) throw new ValidationError("Select a valid gender");
  for (const [key, label] of Object.entries(SELECTIONS)) {
    const id = data[key];
    if ((typeof id !== "number" && typeof id !== "string") ||
        !/^[1-9]\d*$/.test(String(id)) || !Number.isSafeInteger(Number(id))) {
      throw new ValidationError(`Select a valid option for ${label}`);
    }
  }

  // Full name: required, letters only with single spaces between words, 2-50 chars
  if (!validators.name(fullName)) {
    throw new ValidationError("Full name should contain only letters with single spaces between words and be between 2 and 50 characters");
  }

  // Email: required, valid format
  if (!validators.email(email)) {
    throw new ValidationError("Invalid email address");
  }

  // Phone: required, valid 10-digit mobile
  if (!validators.mobile(mobileNo)) {
    throw new ValidationError("Invalid mobile number");
  }

  // Experience: numeric only, allow decimals, min 0, max 60
  if (data.experience !== undefined && data.experience !== "" && data.experience !== null) {
    if (!validators.experience(data.experience)) {
      throw new ValidationError("Enter your experience between 0 and 60 years, with up to two decimal places");
    }
  }

  if (getAgeFromDateOfBirth(dateOfBirth) === null) {
    throw new ValidationError("Birthdate must be valid and no more than 120 years ago");
  }
  if (password.length > 16) throw new ValidationError("Password must be at most 16 characters");
  if (!validators.password(password)) throw new ValidationError("Password must be at least 6 characters");
  if (password !== confirmPassword) throw new ValidationError("Passwords do not match");

  // Required security questions: 2-100 characters after trimming, not whitespace-only, alphabets and spaces only
  const securityQuestions = [
    { label: "Favorite food", value: data.favoriteFood },
    { label: "Childhood nickname", value: data.childhoodNickname },
    { label: "Mother's maiden name", value: data.motherMaidenName },
    { label: "Hobbies", value: data.hobbies },
  ];
  for (const { label, value } of securityQuestions) {
    if (value === undefined || value === null || typeof value !== "string" || value.trim().length === 0) {
      throw new ValidationError(`${label} is required`);
    }
    const trimmed = value.trim();
    if (trimmed.length < 2 || trimmed.length > 100) {
      throw new ValidationError(`${label} must be between 2 and 100 characters`);
    }
    if (!/^[A-Za-z\s]+$/.test(trimmed)) {
      throw new ValidationError(`${label} should contain only alphabets and spaces (no numbers or symbols)`);
    }
  }

  // Optional text fields: trimmed, single-spaced, max length 100
  const optionalTextFields = [
    { label: "Last sewa", value: data.lastSewa },
    { label: "Recommended by", value: data.recommendedBy },
    { label: "Samagam held in", value: data.samagamHeldIn },
  ];
  for (const { label, value } of optionalTextFields) {
    if (value && typeof value === "string") {
      const normalized = normalizeText(value);
      if (normalized.length > 100) {
        throw new ValidationError(`${label} must be at most 100 characters`);
      }
      if (!PATTERNS.alphanumericText.test(normalized)) {
        throw new ValidationError(`${label} must contain letters, spaces, and common punctuation`);
      }
    }
  }

  if (!validators.address(data.address)) {
    throw new ValidationError("Address must be between 5 and 500 characters and contain at least one letter");
  }

  // Remark: optional, max 500, no whitespace-only
  if (data.remark !== undefined && data.remark !== null && data.remark !== "") {
    if (typeof data.remark !== "string" || !validators.remark(data.remark)) {
      throw new ValidationError("Remark cannot contain only spaces and must be at most 500 characters");
    }
  }
};

/**
 * Fetches all dropdown master data in parallel
 */
exports.getDropdownData = async () => {
  const [
    [states],
    [departments],
    [qualifications],
    [sewaLocations],
    [availableDays],
    [shiftTimes],
  ] = await Promise.all([
    promisePool.execute("CALL sp_get_state_details(?)", [null]),
    promisePool.execute("CALL sp_get_department_by_id(?)", [0]),
    promisePool.execute("CALL sp_get_qualification_by_id(?)", [0]),
    promisePool.execute("CALL sp_get_sewalocation_by_id(?)", [0]),
    promisePool.execute("CALL sp_get_available_day_by_id(?)", [0]),
    promisePool.execute("CALL sp_get_shifttime_by_id(?)", [0]),
  ]);

  return {
    states: states[0] || [],
    departments: departments[0] || [],
    qualifications: qualifications[0] || [],
    sewaLocations: sewaLocations[0] || [],
    shiftTimes: shiftTimes[0] || [],
    availableDays: availableDays[0] || [],
  };
};

/**
 * Fetches cities for a given state
 */
exports.getCitiesByState = async (stateId) => {
  const [cities] = await promisePool.execute("CALL sp_get_city_details(?)", [stateId]);
  return cities[0] || [];
};

/**
 * Checks if email already exists
 */
exports.checkEmailExists = async (email) => {
  const { emailExists } = await findExistingUser({ email });
  return emailExists;
};

/**
 * Checks availability of email and mobile number
 */
exports.checkRegistrationAvailability = async ({ email, mobileNo } = {}) => {
  return findExistingUser({ email, mobileNo });
};

/**
 * Creates and registers a new user
 */
exports.createUser = async (rawUserData = {}, filePaths = {}) => {
  // Normalize all string values: trim, collapse whitespace, sanitize
  const data = Object.fromEntries(
    Object.entries(rawUserData).map(([key, value]) => {
      if (typeof value === "string") {
        return [
          key,
          sanitizeInput(value.trim().replace(/\s+/g, " ")),
        ];
      }
      return [key, value];
    })
  );

  data.email = normalizeEmail(data.email);
  data.mobileNo = normalizePhone(data.mobileNo);
  data.password = rawUserData.password;
  data.confirmPassword = rawUserData.confirmPassword;

  // 1. Validation (Fail-fast before DB queries)
  validateUserData(data);

  // 2. Duplicate Check
  const { emailExists, mobileExists } = await findExistingUser({
    email: data.email,
    mobileNo: data.mobileNo,
  });

  const duplicateMessages = [];
  if (emailExists) {
    duplicateMessages.push("Email already registered");
  }
  if (mobileExists) {
    duplicateMessages.push("Mobile number already registered");
  }
  if (duplicateMessages.length > 0) {
    throw new ConflictError(duplicateMessages.join(". "));
  }

  // 3. Normalize values and hash password
  const genderValue = normalizeGender(data.gender);
  const hashedPassword = await bcrypt.hash(data.password, BCRYPT_ROUNDS);
  const loginId = `ms_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  if (typeof filePaths === "function") filePaths = await filePaths();

  // 4. Build parameter array and execute stored procedure
  const paramArr = buildUserProfileParams({
    data,
    filePaths,
    hashedPassword,
    loginId,
    genderValue,
  });

  await promisePool.execute(
    `CALL sp_save_user_profile(${paramArr.map(() => "?").join(",")})`,
    paramArr
  );

  logger.info("User registered successfully", { loginId });

  return {
    success: true,
    message: "User registered successfully",
    data: { email: data.email, loginId },
  };
};

exports.validateUserData = validateUserData;

