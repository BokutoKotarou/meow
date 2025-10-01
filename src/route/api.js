import express from "express";
import { authMiddleware } from "../middleware/auth-middleware.js";
import { sanitizeRequestBody } from "../middleware/validation-middleware.js";
import userController from "../controller/user-controller.js";
import departmentController from "../controller/department-controller.js";
import roleController from "../controller/role-controller.js";
import deviceController from "../controller/device-controller.js";
import webhookController from "../controller/webhook-controller.js";
import attendanceController from "../controller/attendance-controller.js";
import corporateController from "../controller/corporate-controller.js";
import permissionLogController from "../controller/permission-log-controller.js";
import permissionController from "../controller/permission-controller.js";
import payrollController from "../controller/payroll-controller.js";
import bankController from "../controller/bank-controller.js";

const userRouter = express.Router();
userRouter.use(authMiddleware);

userRouter.post(
  "/api/users/register-user",

  userController.registerUser
);
userRouter.get("/api/users", userController.listUser);
userRouter.get(
  "/api/users/:user_id",

  userController.detailUser
);
userRouter.post(
  "/api/users/register-user-to-device",

  userController.registerUserClientToDevices
);
userRouter.get(
  "/api/users/get-user-data-from-device",

  userController.getUserDataFromDevices
);
userRouter.post(
  "/api/users/:user_id/update-user",

  userController.updateUser
);
userRouter.post(
  "/api/users/:user_id/update-employee",

  userController.updateEmployee
);

const departmentRouter = express.Router();
departmentRouter.use(authMiddleware);

departmentRouter.post(
  "/api/departments/create",

  departmentController.createDepartment
);
departmentRouter.get(
  "/api/departments",

  departmentController.listDepartment
);
departmentRouter.get(
  "/api/departments/:department_id",

  departmentController.detailDepartment
);
departmentRouter.post(
  "/api/departments/:department_id/update",

  departmentController.updateDepartment
);

const roleRouter = express.Router();
roleRouter.use(authMiddleware);

roleRouter.post(
  "/api/roles/create",

  roleController.createRole
);
roleRouter.get("/api/roles", roleController.listRole);
roleRouter.get(
  "/api/roles/:role_id",

  roleController.detailRole
);
roleRouter.post(
  "/api/roles/:role_id/update",

  roleController.updateRole
);

const deviceRouter = express.Router();
deviceRouter.use(authMiddleware);

deviceRouter.post(
  "/api/devices/register",

  deviceController.registerDevice
);
deviceRouter.get(
  "/api/devices",

  deviceController.listDevice
);

const webhookRouter = express.Router();
webhookRouter.use(authMiddleware);

webhookRouter.post(
  "/api/webhooks/register",

  webhookController.createWebhookSetting
);
webhookRouter.get(
  "/api/webhooks",

  webhookController.listWebhookSetting
);

const attendanceRouter = express.Router();
attendanceRouter.use(authMiddleware);

attendanceRouter.get(
  "/api/attendances/live-data",

  attendanceController.getLiveAttendance
);
attendanceRouter.get(
  "/api/attendances",

  attendanceController.listAttendance
);
attendanceRouter.get(
  "/api/attendance-corporates",

  attendanceController.listAttendanceByCorporates
);

const corporateRouter = express.Router();
corporateRouter.use(authMiddleware);

corporateRouter.get(
  "/api/corporates",

  corporateController.listCorporate
);
corporateRouter.get(
  "/api/corporates/:corporate_id",

  corporateController.detailCorporate
);
corporateRouter.post(
  "/api/corporates/:corporate_id",

  corporateController.updateCorporate
);

const permissionLogRouter = express.Router();
permissionLogRouter.use(authMiddleware);

permissionLogRouter.get(
  "/api/permission-logs",
  permissionLogController.listLogPermission
);


// Permission
const permissionRouter = express.Router();
permissionRouter.use(authMiddleware);

permissionRouter.post(
  "/api/permission-types/create",
  permissionController.registerPermissionType
);
permissionRouter.get(
  "/api/permission-types",
  permissionController.listPermissionType
);
permissionRouter.get(
  "/api/permission-types/:leave_type_id",
  permissionController.detailPermissionType
);
permissionRouter.post(
  "/api/permission-types/:leave_type_id/update",
  permissionController.updatePermissionType
);
permissionRouter.post(
  "/api/permission-deduction-types/create",
  permissionController.registerPermissionDeductionType
);
permissionRouter.post(
  "/api/permission-deduction-types/:leave_deduction_type_id/update",
  permissionController.updatePermissionDeductionType
)
permissionRouter.get(
  "/api/permission-deduction-types",
  permissionController.listPermissionDeductionType
)
permissionRouter.post(
  "/api/permissions/create",
  permissionController.createPermissionRequest
);
permissionRouter.get(
  "/api/permissions",
  permissionController.listPermissionRequest
);
permissionRouter.get(
  "/api/permissions/:leave_request_id",
  permissionController.detailPermissionRequest
);
permissionRouter.post(
  "/api/permissions/:leave_request_id/action",
  permissionController.actionPermissionRequest
);

//Payroll
const payrollRouter = express.Router();
payrollRouter.use(authMiddleware);

payrollRouter.post(
  "/api/payroll-employees/create",
  payrollController.registerPayrollEmployee
)
payrollRouter.post(
  "/api/payroll-employees/:payroll_employee_id/update",
  payrollController.updatePayrollEmployee
)
payrollRouter.get(
  "/api/payroll-employees",
  payrollController.listPayrollEmployee
)
payrollRouter.get(
  "/api/payroll-employees/:payroll_employee_id",
  payrollController.detailPayrollEmployee
)
payrollRouter.post(
  "/api/payroll-employees/generate-payroll",
  payrollController.generatePayrollEmployee
)
payrollRouter.get(
  "/api/payroll-history",
  payrollController.listPayrollHistory
)
payrollRouter.post(
  "/api/payroll-history/:payroll_history_id/update",
  payrollController.updatePayrollHistory
)
payrollRouter.get(
  "/api/payroll-history/:payroll_history_id/details",
  payrollController.detailPayrollHistory
)
payrollRouter.post(
  "/api/payroll-history/:payroll_history_id/register-payroll-payment",
  payrollController.registerPayrollPayment
)

// Bank
const bankRouter = express.Router();
bankRouter.use(authMiddleware);
bankRouter.post(
  "/api/banks/create",
  bankController.registerBank
)
bankRouter.post(
  "/api/banks/:bank_id/update",
  bankController.updateBank
)
bankRouter.get(
  "/api/banks",
  bankController.listBank
)

export {
  userRouter,
  departmentRouter,
  roleRouter,
  deviceRouter,
  webhookRouter,
  attendanceRouter,
  corporateRouter,
  permissionLogRouter,
  permissionRouter,
  payrollRouter,
  bankRouter
};
