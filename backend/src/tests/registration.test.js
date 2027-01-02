jest.mock("../config/database", () => ({
  promisePool: {
    execute: jest.fn(),
  },
}));

const { promisePool } = require("../config/database");
const registrationService = require("../services/registration");

describe("registration availability", () => {
  it.each(["9123456789", "+919123456789", "919123456789", "09123456789"])(
    "looks up the full national contact number for %s",
    async (mobileNo) => {
      promisePool.execute.mockResolvedValueOnce([[{ email_exists: 0, mobile_exists: 1 }]]);
      const result = await registrationService.checkRegistrationAvailability({ mobileNo });
      expect(promisePool.execute).toHaveBeenCalledWith(expect.any(String), [
        "", "", "9123456789", "9123456789", "+919123456789", "919123456789", "09123456789",
      ]);
      expect(result).toEqual({ available: false, emailExists: false, mobileExists: true });
    }
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("detects existing email and mobile values returned as numeric flags", async () => {
    promisePool.execute.mockResolvedValueOnce([
      [{ email_exists: 1, mobile_exists: 1 }],
    ]);

    await expect(
      registrationService.checkRegistrationAvailability({
        email: " Person@Example.com ",
        mobileNo: "9876543210",
      })
    ).resolves.toEqual({
      emailExists: true,
      mobileExists: true,
      available: false,
    });

    expect(promisePool.execute).toHaveBeenCalledWith(
      expect.stringContaining("AS email_exists"),
      ["person@example.com", "person@example.com", "9876543210", "9876543210", "+919876543210", "919876543210", "09876543210"]
    );
  });

  it("treats string zero flags as not existing", async () => {
    promisePool.execute.mockResolvedValueOnce([
      [{ email_exists: "0", mobile_exists: "0" }],
    ]);

    await expect(
      registrationService.checkRegistrationAvailability({
        email: "person@example.com",
        mobileNo: "9876543210",
      })
    ).resolves.toEqual({
      emailExists: false,
      mobileExists: false,
      available: true,
    });
  });
});

describe("registration lookup against stored values", () => {
  const { DatabaseSync } = require("node:sqlite");
  let db;
  beforeEach(() => {
    db = new DatabaseSync(":memory:");
    db.exec("CREATE TABLE registration_tbl (email TEXT, mobile_no TEXT, is_deleted INTEGER)");
    promisePool.execute.mockImplementationOnce(async (sql, args) => [[db.prepare(sql).get(...args)]]);
  });
  afterEach(() => db.close());

  it.each([
    ["\tStaff@Example.test\r\n", "7000000000", 0, true, false],
    ["other@example.test", "(+91) 91234-56789", 0, false, true],
    ["staff@example.test", "09123456789", null, true, true],
    ["staff@example.test", "9123456789", 1, false, false],
    ["other@example.test", "+44 9123456789", 0, false, false],
  ])("matches stored email %s, phone %s and deletion flag %s", async (email, phone, deleted, emailExists, mobileExists) => {
    db.prepare("INSERT INTO registration_tbl VALUES (?, ?, ?)").run(email, phone, deleted);
    await expect(registrationService.checkRegistrationAvailability({
      email: "staff@example.test", mobileNo: "9123456789",
    })).resolves.toEqual({ emailExists, mobileExists, available: !emailExists && !mobileExists });
  });
});

it("rejects an incomplete database result instead of approving the details", async () => {
  promisePool.execute.mockResolvedValueOnce([[{ email_exists: 0 }]]);
  await expect(registrationService.checkRegistrationAvailability({ email: "staff@example.test" }))
    .rejects.toThrow("Unable to verify registration details");
});

describe("validation of user data", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const validData = () => ({
    title: "Mr",
    fullName: "John Doe",
    email: "john.doe@example.com",
    password: "Password123",
    confirmPassword: "Password123",
    mobileNo: "9876543210",
    dateOfBirth: "1990-01-01",
    experience: "5",
    favoriteFood: "Rice",
    childhoodNickname: "Johnny",
    motherMaidenName: "Smith",
    hobbies: "Reading Books",
    samagamHeldIn: "Delhi",
    lastSewa: "First Aid",
    recommendedBy: "Admin",
    address: "123 Main Street",
    stateId: "1",
    cityId: "2",
    qualificationId: "3",
    departmentId: "4",
    availableDayId: "5",
    shiftTimeId: "6",
    gender: "male",
    userType: "ms",
    isAaproved: 0,
  });

  it.each(["title", "gender", "address", "stateId", "cityId", "departmentId",
    "qualificationId", "availableDayId", "shiftTimeId"])("rejects a missing %s before querying MySQL", async field => {
    const data = validData();
    delete data[field];
    await expect(registrationService.createUser(data)).rejects.toMatchObject({ name: "ValidationError", statusCode: 400 });
    expect(promisePool.execute).not.toHaveBeenCalled();
  });

  it.each([
    ["title", "Unknown"], ["gender", "4"], ["gender", "1abc"], ["cityId", "0"],
    ["stateId", "-1"], ["shiftTimeId", "2x"], ["departmentId", "1.5"],
    ["qualificationId", [1]], ["availableDayId", " "], ["address", "12345"],
    ["fullName", "A"], ["experience", "61"], ["hobbies", "123"],
    ["password", " abcde"], ["password", "12345678901234567"],
  ])("rejects invalid %s (%j) as a validation error", async (field, value) => {
    const data = { ...validData(), [field]: value };
    if (field === "password") data.confirmPassword = value;
    await expect(registrationService.createUser(data)).rejects.toMatchObject({ name: "ValidationError", statusCode: 400 });
    expect(promisePool.execute).not.toHaveBeenCalled();
  });

  describe("registration API", () => {
    afterEach(() => promisePool.execute.mockReset());
    const express = require("express");
    const request = require("supertest");
    const { issueSession } = require("../services/session");
    const app = express();
    app.use(express.json());
    app.use("/api/registration", require("../routes/registration"));
    app.use(require("../middlewares/error"));
    const post = () => request(app).post("/api/registration/register");
    const staffPost = (role = "admin") => {
      const actor = { reg_id: 9, login_id: "tester", user_type: role, password: "test-only" };
      promisePool.execute.mockResolvedValueOnce([[actor]]);
      return request(app).post("/api/registration/admin/register").set("Authorization", "Bearer " + issueSession(actor));
    };
    const available = [[{ email_exists: 0, mobile_exists: 0 }]];
    const duplicate = [[{ email_exists: 1, mobile_exists: 0 }]];

    it("returns HTTP 400 for invalid user input, including single-letter names", async () => {
      const result = await post().send({ ...validData(), fullName: "A" }).expect(400);
      expect(result.body.message).toContain("Full name");
      expect(promisePool.execute).not.toHaveBeenCalled();
    });

    it("rejects unauthenticated and non-admin staff on the admin route", async () => {
      await request(app).post("/api/registration/admin/register").send(validData()).expect(401);
      await staffPost("ms").send(validData()).expect(403);
      expect(promisePool.execute).toHaveBeenCalledTimes(1);
    });

    it("ignores public remarks and gives identical responses for new and duplicate requests", async () => {
      promisePool.execute.mockResolvedValueOnce(available).mockResolvedValueOnce([[]]).mockResolvedValueOnce(duplicate);
      const data = { ...validData(), remark: "Test remark", userType: "admin" };
      const created = await post().send(data).expect(201);
      const existing = await post().send(data).expect(201);
      expect(existing.body).toEqual(created.body);
      expect(promisePool.execute.mock.calls[1][1][23]).toBe("");
      expect(promisePool.execute).toHaveBeenCalledTimes(3);
    });

    it("passes the authenticated admin's remark to the existing procedure", async () => {
      const submission = staffPost();
      promisePool.execute.mockResolvedValueOnce(available).mockResolvedValueOnce([[]]);
      await submission.field({ ...validData(), remark: "  Test   remark  " }).expect(201);
      const [sql, params] = promisePool.execute.mock.calls[2];
      expect(sql).toContain("CALL sp_save_user_profile(");
      expect(params).toHaveLength(34);
      expect(params[23]).toBe("Test remark");
      expect(params[33]).toBe(0);
    });

    it("reports admin duplicates at submission even after the earlier availability check", async () => {
      const submission = staffPost();
      promisePool.execute.mockResolvedValueOnce(duplicate);
      const result = await submission.send(validData()).expect(409);
      expect(result.body.message).toMatch(/email already registered/i);
      expect(promisePool.execute).toHaveBeenCalledTimes(2);
    });

    it.each(["public", "admin"])("handles a duplicate reported by the insert procedure for %s", async role => {
      const submission = role === "admin" ? staffPost() : post();
      promisePool.execute.mockResolvedValueOnce(available)
        .mockRejectedValueOnce(new Error("Duplicate entry in registration_tbl"));
      const result = await submission.send(validData()).expect(role === "admin" ? 409 : 201);
      expect(result.body.message).toBe(role === "admin"
        ? "Email or mobile number already registered."
        : "Registration request received.");
    });

    it("accepts files exactly at the 2 MB boundary", async () => {
      // A duplicate reaches the lookup without ever storing an image.
      promisePool.execute.mockResolvedValueOnce(duplicate);
      await post().field(validData()).attach("profilePic", Buffer.alloc(2 * 1024 * 1024), "photo.png").expect(201);
      expect(promisePool.execute).toHaveBeenCalledTimes(1);
    });

    it.each(["profilePic", "certificate"])("limits %s to 2 MB before validation or storage", async field => {
      const result = await post().attach(field, Buffer.alloc(2 * 1024 * 1024 + 1), "sample.png").expect(400);
      expect(result.body.message).toContain("2 MB");
      expect(promisePool.execute).not.toHaveBeenCalled();
    });
  });

  it("accepts valid data with no errors", async () => {
    promisePool.execute.mockResolvedValueOnce([
      [{ email_exists: 0, mobile_exists: 0 }],
    ]);
    promisePool.execute.mockResolvedValueOnce([[{}]]);
    await expect(registrationService.createUser(validData(), {})).resolves.toEqual(
      expect.objectContaining({
        success: true,
      })
    );
  });

  it("assigns the pending staff profile and operational defaults on the server", async () => {
    promisePool.execute.mockResolvedValueOnce([[{ email_exists: 0, mobile_exists: 0 }]]).mockResolvedValueOnce([[{}]]);
    await registrationService.createUser({ ...validData(), userType: "other", isAaproved: 1, isPresent: 1, passEntry: 1, sewaLocationId: 3 });
    const params = promisePool.execute.mock.calls[1][1];
    expect(params[2]).toBe("ms");
    expect(params[3]).toMatch(/^ms_/);
    expect(params.slice(20, 23)).toEqual([0, 0, 0]);
    expect(params[33]).toBe(0);
  });

  it("rejects whitespace-only full name", () => {
    let threwError;
    try {
      const data = validData();
      data.fullName = "   ";
      registrationService.validateUserData(data);
    } catch (error) {
      threwError = error;
    }
    expect(threwError).toBeDefined();
    expect(threwError.message).toContain("Full name is required");
  });

  it("rejects too short or too long full name", () => {
    let threwError;
    try {
      const data = validData();
      data.fullName = "A";
      registrationService.validateUserData(data);
    } catch (error) {
      threwError = error;
    }
    expect(threwError).toBeDefined();
    expect(threwError.message).toContain("Full name should contain only letters");
  });

  it("rejects full name with special characters and numbers", () => {
    let threwError;
    try {
      const data = validData();
      data.fullName = "John123Doe!";
      registrationService.validateUserData(data);
    } catch (error) {
      threwError = error;
    }
    expect(threwError).toBeDefined();
    expect(/Full name should contain only letters with single spaces between words/.test(threwError.message)).toBe(true);
  });

  it("rejects whitespace-only favorite food", () => {
    let threwError;
    try {
      const data = validData();
      data.favoriteFood = "   ";
      registrationService.validateUserData(data);
    } catch (error) {
      threwError = error;
    }
    expect(threwError).toBeDefined();
    expect(threwError.message).toContain("Favorite food is required");
  });

  it("rejects whitespace-only childhood nickname", () => {
    let threwError;
    try {
      const data = validData();
      data.childhoodNickname = "\t\t";
      registrationService.validateUserData(data);
    } catch (error) {
      threwError = error;
    }
    expect(threwError).toBeDefined();
    expect(threwError.message).toContain("Childhood nickname is required");
  });

  it("rejects whitespace-only mother's maiden name", () => {
    let threwError;
    try {
      const data = validData();
      data.motherMaidenName = "   ";
      registrationService.validateUserData(data);
    } catch (error) {
      threwError = error;
    }
    expect(threwError).toBeDefined();
    expect(threwError.message).toContain("Mother's maiden name is required");
  });

  it("rejects whitespace-only hobbies", () => {
    let threwError;
    try {
      const data = validData();
      data.hobbies = "";
      registrationService.validateUserData(data);
    } catch (error) {
      threwError = error;
    }
    expect(threwError).toBeDefined();
    expect(threwError.message).toContain("Hobbies is required");
  });

  it("rejects numbers in security questions (favorite food, nickname, maiden name, hobbies)", () => {
    for (const [field, label] of [
      ["favoriteFood", "Favorite food"],
      ["childhoodNickname", "Childhood nickname"],
      ["motherMaidenName", "Mother's maiden name"],
      ["hobbies", "Hobbies"],
    ]) {
      let threwError;
      try {
        const data = validData();
        data[field] = "2435";
        registrationService.validateUserData(data);
      } catch (error) {
        threwError = error;
      }
      expect(threwError).toBeDefined();
      expect(threwError.message).toContain(`${label} should contain only alphabets and spaces (no numbers or symbols)`);
    }
  });

  it("accepts trimmed and collapsed full name", () => {
    const data = validData();
    const original = data.fullName;
    data.fullName = original + "  ";
    expect(() => registrationService.validateUserData(data)).not.toThrow();
    data.fullName = original;
    expect(() => registrationService.validateUserData(data)).not.toThrow();
  });

  it("accepts phone with spaces, dashes, and +91 prefix", () => {
    const data = validData();
    data.mobileNo = " +91 98 7654 3210 - ";
    expect(() => registrationService.validateUserData(data)).not.toThrow();
    data.mobileNo = "9876543210";
    expect(() => registrationService.validateUserData(data)).not.toThrow();
  });

  it("rejects invalid phone format", () => {
    let threwError;
    try {
      const data = validData();
      data.mobileNo = "1234567890"; // starts with 1, not 6-9
      registrationService.validateUserData(data);
    } catch (error) {
      threwError = error;
    }
    expect(threwError).toBeDefined();
    expect(threwError.message).toContain("Invalid mobile number");
  });

  it("rejects phone with letters", () => {
    let threwError;
    try {
      const data = validData();
      data.mobileNo = "abcdefghij";
      registrationService.validateUserData(data);
    } catch (error) {
      threwError = error;
    }
    expect(threwError).toBeDefined();
    expect(threwError.message).toContain("Invalid mobile number");
  });

  it("accepts valid experience values including decimals", () => {
    for (const exp of ["5", "2.5", "10.5", "60"]) {
      const data = validData();
      data.experience = exp;
      expect(() => registrationService.validateUserData(data)).not.toThrow();
      data.experience = "5";
    }
  });

  it("rejects negative experience", () => {
    let threwError;
    try {
      const data = validData();
      data.experience = "-1";
      registrationService.validateUserData(data);
    } catch (error) {
      threwError = error;
    }
    expect(threwError).toBeDefined();
    expect(threwError.message).toContain("Enter your experience");
  });

  it("rejects experience greater than 60", () => {
    let threwError;
    try {
      const data = validData();
      data.experience = "61";
      registrationService.validateUserData(data);
    } catch (error) {
      threwError = error;
    }
    expect(threwError).toBeDefined();
    expect(threwError.message).toContain("Enter your experience");
  });

  it("rejects experience with letters", () => {
    let threwError;
    try {
      const data = validData();
      data.experience = "2.5 years";
      registrationService.validateUserData(data);
    } catch (error) {
      threwError = error;
    }
    expect(threwError).toBeDefined();
    expect(threwError.message).toContain("Enter your experience");
  });

  it("accepts email with uppercase letters and trims leading/trailing spaces", () => {
    const data = validData();
    data.email = "  JOHN.DOE@EXAMPLE.COM  ";
    expect(() => registrationService.validateUserData(data)).not.toThrow();
  });

  it("rejects invalid email format", () => {
    let threwError;
    try {
      const data = validData();
      data.email = "not-an-email";
      registrationService.validateUserData(data);
    } catch (error) {
      threwError = error;
    }
    expect(threwError).toBeDefined();
    expect(threwError.message).toContain("Invalid email address");
  });

  it("rejects email with spaces in local part", () => {
    let threwError;
    try {
      const data = validData();
      data.email = "john doe@example.com";
      registrationService.validateUserData(data);
    } catch (error) {
      threwError = error;
    }
    expect(threwError).toBeDefined();
    expect(threwError.message).toContain("Invalid email address");
  });

  it("rejects short password", () => {
    let threwError;
    try {
      const data = validData();
      data.password = "Ab1";
      registrationService.validateUserData(data);
    } catch (error) {
      threwError = error;
    }
    expect(threwError).toBeDefined();
    expect(threwError.message).toContain("at least 6 characters");
  });

  it("rejects mismatched passwords", () => {
    let threwError;
    try {
      const data = validData();
      data.confirmPassword = "DifferentPass1";
      registrationService.validateUserData(data);
    } catch (error) {
      threwError = error;
    }
    expect(threwError).toBeDefined();
    expect(threwError.message).toContain("Passwords do not match");
  });

  it("rejects invalid date of birth", () => {
    let threwError;
    try {
      const data = validData();
      data.dateOfBirth = "2000-13-01"; // invalid month
      registrationService.validateUserData(data);
    } catch (error) {
      threwError = error;
    }
    expect(threwError).toBeDefined();
    expect(threwError.message).toContain("Birthdate must be valid");
  });

  it("rejects future date of birth", () => {
    let threwError;
    try {
      const data = validData();
      data.dateOfBirth = "2030-01-01"; // more than 120 years from now
      registrationService.validateUserData(data);
    } catch (error) {
      threwError = error;
    }
    expect(threwError).toBeDefined();
    expect(threwError.message).toContain("Birthdate must be valid");
  });

  it("accepts normalized optional fields (lastSewa, recommendedBy, samagamHeldIn)", () => {
    const data = validData();
    data.lastSewa = "  First Aid  ";
    data.recommendedBy = "  Dr. Smith  ";
    data.samagamHeldIn = "  Delhi  ";
    expect(() => registrationService.validateUserData(data)).not.toThrow();
  });

  it("rejects long optional text field", () => {
    let threwError;
    try {
      const data = validData();
      data.lastSewa = "a".repeat(101);
      registrationService.validateUserData(data);
    } catch (error) {
      threwError = error;
    }
    expect(threwError).toBeDefined();
    expect(threwError.message).toContain("must be at most 100 characters");
  });

  it("rejects optional field with special characters", () => {
    let threwError;
    try {
      const data = validData();
      data.samagamHeldIn = "Delhi!@#$%^&*()";
      registrationService.validateUserData(data);
    } catch (error) {
      threwError = error;
    }
    expect(threwError).toBeDefined();
    expect(threwError.message).toContain("Samagam held in must contain letters");
  });

  it("rejects address without a letter", () => {
    let threwError;
    try {
      const data = validData();
      data.address = "123!";
      registrationService.validateUserData(data);
    } catch (error) {
      threwError = error;
    }
    expect(threwError).toBeDefined();
    expect(threwError.message).toContain("Address");
  });

  it("accepts short but valid optional field (minimum 2 chars for required text fields)", () => {
    const data = validData();
    data.favoriteFood = "a"; // 1 char, should fail
    let threwError;
    try {
      registrationService.validateUserData(data);
    } catch (error) {
      threwError = error;
    }
    expect(threwError).toBeDefined();
    expect(threwError.message).toContain("Favorite food");
  });
});

describe("duplicate check", () => {
  it("returns available when neither email nor mobile exists", async () => {
    promisePool.execute.mockResolvedValueOnce([
      [{ email_exists: "0", mobile_exists: "0" }],
    ]);

    const result = await registrationService.checkRegistrationAvailability({
      email: "new@example.com",
      mobileNo: "9876543210",
    });

    expect(result.available).toBe(true);
    expect(result.emailExists).toBe(false);
    expect(result.mobileExists).toBe(false);
  });
});
