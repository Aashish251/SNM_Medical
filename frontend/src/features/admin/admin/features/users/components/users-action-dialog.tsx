import { useForm } from "react-hook-form";
import { showSubmittedData } from "@admin/lib/show-submitted-data";
import { isValidEmail, validatePassword, validationRules, trimFormValues } from "@admin/lib/form-validation";
import { Button } from "@admin/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@admin/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@admin/components/ui/form";
import { Input } from "@admin/components/ui/input";
import { PasswordInput } from "@admin/components/password-input";
import { SelectDropdown } from "@admin/components/select-dropdown";
import { roles } from "../data/data";
import { type User } from "../data/schema";

type UserForm = {
  firstName: string;
  lastName: string;
  username: string;
  phoneNumber: string;
  email: string;
  password: string;
  role: string;
  confirmPassword: string;
  isEdit: boolean;
};

type UserActionDialogProps = {
  currentRow?: User;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function UsersActionDialog({
  currentRow,
  open,
  onOpenChange,
}: UserActionDialogProps) {
  const isEdit = !!currentRow;
  const form = useForm<UserForm>({
    defaultValues: isEdit
      ? {
          ...currentRow,
          password: "",
          confirmPassword: "",
          isEdit,
        }
      : {
          firstName: "",
          lastName: "",
          username: "",
          email: "",
          role: "",
          phoneNumber: "",
          password: "",
          confirmPassword: "",
          isEdit,
        },
  });

  const onSubmit = (values: UserForm) => {
    form.reset();
    showSubmittedData(trimFormValues(values));
    onOpenChange(false);
  };

  const isPasswordTouched = !!form.formState.dirtyFields.password;

  return (
    <Dialog
      open={open}
      onOpenChange={(state) => {
        form.reset();
        onOpenChange(state);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="text-start">
          <DialogTitle>{isEdit ? "Edit User" : "Add New User"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "Update the user here. " : "Create new user here. "}
            Click save when you&apos;re done.
          </DialogDescription>
        </DialogHeader>
        <div className="min-w-0 py-1 sm:max-h-[min(26.25rem,50dvh)] sm:overflow-y-auto sm:pe-3">
          <Form {...form}>
            <form
              id="user-form"
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-4 px-0.5"
            >
              <FormField
                control={form.control}
                name="firstName"
                rules={validationRules.required("First Name")}
                render={({ field }) => (
                  <FormItem className="grid grid-cols-1 items-center sm:grid-cols-6 space-y-0 gap-x-4 gap-y-1">
                    <FormLabel className="sm:col-span-2 sm:text-end">First Name</FormLabel>
                    <FormControl>
                      <Input placeholder="John" className="min-w-0 sm:col-span-4" autoComplete="off" {...field} />
                    </FormControl>
                    <FormMessage className="sm:col-span-4 sm:col-start-3" />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="lastName"
                rules={validationRules.required("Last Name")}
                render={({ field }) => (
                  <FormItem className="grid grid-cols-1 items-center sm:grid-cols-6 space-y-0 gap-x-4 gap-y-1">
                    <FormLabel className="sm:col-span-2 sm:text-end">Last Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Doe" className="min-w-0 sm:col-span-4" autoComplete="off" {...field} />
                    </FormControl>
                    <FormMessage className="sm:col-span-4 sm:col-start-3" />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="username"
                rules={validationRules.required("Username")}
                render={({ field }) => (
                  <FormItem className="grid grid-cols-1 items-center sm:grid-cols-6 space-y-0 gap-x-4 gap-y-1">
                    <FormLabel className="sm:col-span-2 sm:text-end">Username</FormLabel>
                    <FormControl>
                      <Input placeholder="john_doe" className="min-w-0 sm:col-span-4" {...field} />
                    </FormControl>
                    <FormMessage className="sm:col-span-4 sm:col-start-3" />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                rules={validationRules.requiredEmail("Email")}
                render={({ field }) => (
                  <FormItem className="grid grid-cols-1 items-center sm:grid-cols-6 space-y-0 gap-x-4 gap-y-1">
                    <FormLabel className="sm:col-span-2 sm:text-end">Email</FormLabel>
                    <FormControl>
                      <Input placeholder="john.doe@gmail.com" className="min-w-0 sm:col-span-4" {...field} />
                    </FormControl>
                    <FormMessage className="sm:col-span-4 sm:col-start-3" />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="phoneNumber"
                rules={validationRules.required("Phone number")}
                render={({ field }) => (
                  <FormItem className="grid grid-cols-1 items-center sm:grid-cols-6 space-y-0 gap-x-4 gap-y-1">
                    <FormLabel className="sm:col-span-2 sm:text-end">Phone Number</FormLabel>
                    <FormControl>
                      <Input placeholder="+123456789" className="min-w-0 sm:col-span-4" {...field} />
                    </FormControl>
                    <FormMessage className="sm:col-span-4 sm:col-start-3" />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="role"
                rules={validationRules.required("Role")}
                render={({ field }) => (
                  <FormItem className="grid grid-cols-1 items-center sm:grid-cols-6 space-y-0 gap-x-4 gap-y-1">
                    <FormLabel className="sm:col-span-2 sm:text-end">Role</FormLabel>
                    <SelectDropdown
                      defaultValue={field.value}
                      onValueChange={field.onChange}
                      placeholder="Select a role"
                      className="min-w-0 sm:col-span-4"
                      items={roles.map(({ label, value }) => ({ label, value }))}
                    />
                    <FormMessage className="sm:col-span-4 sm:col-start-3" />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                rules={{
                  validate: (value) => validatePassword(value, isEdit),
                }}
                render={({ field }) => (
                  <FormItem className="grid grid-cols-1 items-center sm:grid-cols-6 space-y-0 gap-x-4 gap-y-1">
                    <FormLabel className="sm:col-span-2 sm:text-end">Password</FormLabel>
                    <FormControl>
                      <PasswordInput
                        placeholder="e.g., S3cur3P@ssw0rd"
                        className="min-w-0 sm:col-span-4"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="sm:col-span-4 sm:col-start-3" />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="confirmPassword"
                rules={{
                  validate: (value) => {
                    const password = form.getValues("password").trim();
                    if (isEdit && !password) return true;
                    return password === value.trim() || "Passwords don't match.";
                  },
                }}
                render={({ field }) => (
                  <FormItem className="grid grid-cols-1 items-center sm:grid-cols-6 space-y-0 gap-x-4 gap-y-1">
                    <FormLabel className="sm:col-span-2 sm:text-end">Confirm Password</FormLabel>
                    <FormControl>
                      <PasswordInput
                        disabled={!isPasswordTouched}
                        placeholder="e.g., S3cur3P@ssw0rd"
                        className="min-w-0 sm:col-span-4"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="sm:col-span-4 sm:col-start-3" />
                  </FormItem>
                )}
              />
            </form>
          </Form>
        </div>
        <DialogFooter>
          <Button type="submit" form="user-form">
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
