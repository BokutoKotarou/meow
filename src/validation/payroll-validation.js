import { yearsToDays } from "date-fns";

const registerPayrollEmployeeValidation = {
    type: "object",
    properties: {
        employee_id : { type: "string", maxLength: 50 },
        basic_salary : { type: "integer", minimum: 0  },
        salary_type : { type: "string", enum: ["DAILY", "WEEKLY", "MONTHLY"] },
        old_age_security_benefits : { type: "integer", minimum: 0 },
        meal_allowance_type : { type: "string", enum: ["FLAT", "NO_FLAT"] },
        meal_allowance : { type: "integer", minimum: 0 },
        transportation_allowance: { type: "integer", minimum: 0 },
        fixed_allowance : { type: "integer", minimum: 0 },
        position_allowance : { type: "integer", minimum: 0 },
        attendance_incentive : { type: "integer", minimum: 0 },
        overtime_pay : { type: "integer", minimum: 0 },
        overtime_status : { type: "string", enum: ["YES", "NO"] },
        bank_account: {
            type: "object",
            properties: {
                bank_id            : { type: "string", maxLength: 50 },
                account_number    : { type: "string", maxLength: 50 },
                account_name      : { type: "string", maxLength: 50 }
            },
            required: ["bank_id", "account_number", "account_name"],
            additionalProperties: false
        }
    },
    required: ["employee_id", "basic_salary", "salary_type", "old_age_security_benefits", "meal_allowance_type", "meal_allowance", "transportation_allowance", "fixed_allowance", "position_allowance", "attendance_incentive", "overtime_pay", "overtime_status", "bank_account"],
    additionalProperties: false
};

const updatePayrollEmployeeValidation = {
    type: "object",
    properties: {
        payroll_employee_id : { type: "string", maxLength: 50 },
        basic_salary : { type: "integer", minimum: 0  },
        salary_type: {
            type: "string",
            enum: ["DAILY", "WEEKLY", "MONTHLY"],
            default: "MONTHLY"
        },
        old_age_security_benefits : { type: "integer", minimum: 0 },
        meal_allowance_type : { type: "string", enum: ["FLAT", "NO_FLAT"] },
        meal_allowance : { type: "integer", minimum: 0 },
        transportation_allowance: { type: "integer", minimum: 0 },
        fixed_allowance : { type: "integer", minimum: 0 },
        position_allowance : { type: "integer", minimum: 0 },
        attendance_incentive : { type: "integer", minimum: 0 },
        overtime_pay : { type: "integer", minimum: 0 },
        overtime_status : { type: "string", enum: ["YES", "NO"] },
        bank_account: {
            type: "object",
            properties: {
                payroll_bank_id    : { type: "string", maxLength: 50 },
                bank_id            : { type: "string", maxLength: 50 },
                account_number    : { type: "string", maxLength: 50 },
                account_name      : { type: "string", maxLength: 50 }
            },
            required: ["payroll_bank_id", "bank_id", "account_number", "account_name"],
            additionalProperties: false
        }
    },
    required: ["payroll_employee_id", "basic_salary", "salary_type", "old_age_security_benefits", "meal_allowance_type", "meal_allowance", "transportation_allowance", "fixed_allowance", "position_allowance", "attendance_incentive", "overtime_pay", "overtime_status"],
    additionalProperties: false
}

const listPayrollEmployeeValidation = {
    type: "object",
    properties: {
        q: { type: ["string", "null"], default: null },
        corporate_id: {
            type: "string",
            maxLength: 50,
            default: null,
            nullable: true
        },
        page: { type: "integer", minimum: 1, default: 1 },
        limit: { type: "integer", minimum: 1, default: 10 }
    },
    required: ["page", "limit"],
    additionalProperties: false
};

const detailPayrollEmployeeValidation = {
    type: "object",
    properties: {
        payroll_employee_id: { type: "string", maxLength: 50, minLength: 1 },
        user_id : { type: "string", maxLength: 50 },
        employee_id : { type: "string", maxLength: 50 }
    },
    additionalProperties: false
};

const registerPayrollHistoryValidation = {
    type: "object",
    properties: {
        payroll_employee_id : { type: "string", maxLength: 50 },
        employee_id : { type: "string", maxLength: 50 },
        basic_salary : { type: "integer", minimum: 0  },
        position_allowance : { type: "integer", minimum: 0 },
        transportation_allowance : { type: "integer", minimum: 0 },
        fixed_allowance : { type: "integer", minimum: 0 },
        meal_allowance : { type: "integer", minimum: 0 },
        overtime_pay : { type: "integer", minimum: 0 },
        attendance_incentive : { type: "integer", minimum: 0 },
        monthly_bonus : { type: "integer", minimum: 0 },
        reward_bonus : { type: "integer", minimum: 0 },
        basic_salary_deduction : { type: "integer", minimum: 0 },
        meal_deduction : { type: "integer", minimum: 0 },
        transportation_deduction : { type: "integer", minimum: 0 },
        loan_deduction  : { type: "integer", minimum: 0 },
        cooperative_deduction : { type: "integer", minimum: 0 },
        other_deduction : { type: "integer", minimum: 0 },
        total_basic_salary : { type: "integer", minimum: 0 },
        total_overtime_salary : { type: "integer", minimum: 0 },
        salary_type : { type: "string", enum: ["DAILY", "WEEKLY", "MONTHLY"] },
        total_bonus : { type: "integer", minimum: 0 },
        total_deduction : { type: "integer", minimum: 0 },
        grand_total : { type: "integer", minimum: 0 },
        payroll_date : { type: "string", format: "date-time" },
        overall_status : { type: "string", enum: ["PENDING", "PROCESS", "CANCELLED"] },
        process_status : { type: "string", enum: ["UNPAID", "PAID", "PARTIAL"] },
        total_paid : { type: "integer", minimum: 0 },
        total_unpaid : { type: "integer", minimum: 0 },
        workig_days : { type: "integer", minimum: 0 },
        overtime_hours : { type: "integer", minimum: 0 }
    },
    required : ["payroll_employee_id", "employee_id", "basic_salary", "position_allowance", "transportation_allowance", "fixed_allowance", "meal_allowance", "overtime_pay", "attendance_incentive", "monthly_bonus", "reward_bonus", "basic_salary_deduction", "meal_deduction", "transportation_deduction", "loan_deduction", "cooperative_deduction", "other_deduction", "total_basic_salary", "total_overtime_salary", "total_bonus", "total_deduction", "grand_total", "payroll_date", "overall_status", "process_status", "total_paid", "total_unpaid", "workig_days", "overtime_hours"],
    additionalProperties: false
}

const updatePayrollHistoryValidation = {
    type: "object",
    properties: {
        payroll_history_id : { type: "string", maxLength: 50 },
        payroll_employee_id : { type: "string", maxLength: 50 },
        employee_id : { type: "string", maxLength: 50 },
        basic_salary : { type: "integer", minimum: 0  },
        position_allowance : { type: "integer", minimum: 0 },
        transportation_allowance : { type: "integer", minimum: 0 },
        fixed_allowance : { type: "integer", minimum: 0 },
        meal_allowance : { type: "integer", minimum: 0 },
        overtime_pay : { type: "integer", minimum: 0 },
        attendance_incentive : { type: "integer", minimum: 0 },
        monthly_bonus : { type: "integer", minimum: 0 },
        reward_bonus : { type: "integer", minimum: 0 },
        basic_salary_deduction : { type: "integer", minimum: 0 },
        meal_deduction : { type: "integer", minimum: 0 },
        transportation_deduction : { type: "integer", minimum: 0 },
        loan_deduction  : { type: "integer", minimum: 0 },
        cooperative_deduction : { type: "integer", minimum: 0 },
        other_deduction : { type: "integer", minimum: 0 },
        total_basic_salary : { type: "integer", minimum: 0 },
        total_overtime_salary : { type: "integer", minimum: 0 },
        total_bonus : { type: "integer", minimum: 0 },
        total_deduction : { type: "integer", minimum: 0 },
        grand_total : { type: "integer", minimum: 0 },
        payroll_date : { type: "string", format: "date-time" },
        overall_status : { type: "string", enum: ["PENDING", "PROCESS", "CANCELLED"] },
        process_status : { type: "string", enum: ["UNPAID", "PAID", "PARTIAL"] },
        total_paid : { type: "integer", minimum: 0 },
        total_unpaid : { type: "integer", minimum: 0 },
        workig_days : { type: "integer", minimum: 0 },
        leave_total : { type: "integer", minimum: 0},
        total_working_days : { type: "integer", minimum: 0},
        overtime_hours : { type: "integer", minimum: 0 },
        leave_ilegal_days: { type: "integer", minimum: 0},
        leave_legal_days: { type: "integer", minimum: 0},
        total_salary: { type: "integer", minimum: 0}
    },
    required : ["payroll_history_id"],
    additionalProperties: false
}

const listPayrollHistoryValidation = {
    type: "object",
    properties: {
        q: { type: ["string", "null"], default: null },
        corporate_id: {
            type: "string",
            maxLength: 50,
            default: null,
            nullable: true
        },
        start_date : { type: "string", format: "date-time" },
        end_date : { type: "string", format: "date-time"},
        process_status : { type: ["string", "null"], enum: ["UNPAID", "PAID", "PARTIAL"], default: null},
        page: { type: "integer", minimum: 1, default: 1 },
        limit: { type: "integer", minimum: 1, default: 10 }
    }
}

const generatePayrollHistoryValidation = {
    type: "object",
    properties: {
        salary_type : { type: "string", enum: ["DAILY", "WEEKLY", "MONTHLY"] },
        start_date : { type: "string", format: "date-time" },
        end_date : { type: "string", format: "date-time" },
        total_day : { type: "integer", minimum: 0 },
        total_holiday : { type: "integer", minimum: 0 },
        total_working_days : { type: "integer", minimum: 0 }
    },
    required: ["salary_type", "start_date", "end_date", "total_day", "total_holiday", "total_working_days"],
    additionalProperties: false
}

const detailPayrollHistoryValidation = {
    type: "object",
    properties: {
        payroll_history_id: { type: "string", maxLength: 50, minLength: 1 }
    },
    required: ["payroll_history_id"],
    additionalProperties: false
}

const registerPayrollPaymentValidation = {
    type: "object",
    properties: {
        payroll_history_id : { type: "string", maxLength: 50 },
        // user_id : { type: "string", maxLength: 50 },
        // employee_id : { type: "string", maxLength: 50 },
        payment_date : { type: "string", format: "date-time" },
        amount : { type: "integer", minimum: 0 },
        payment_code : { type: "string", maxLength: 50 },
        status : { type: "string", enum: ["PENDING", "SUCCESS", "FAILED", "CANCELLED"] },
        note : { type: "string", maxLength: 255 },
        // payment_type : { type: "string", enum: ["CASH", "TRANSFER"] }
    },
    required: ["payroll_history_id", "amount", "payment_date", "payment_code"],
    additionalProperties: false
}

export {
    registerPayrollEmployeeValidation,
    updatePayrollEmployeeValidation,
    listPayrollEmployeeValidation,
    detailPayrollEmployeeValidation,
    registerPayrollHistoryValidation,
    updatePayrollHistoryValidation,
    generatePayrollHistoryValidation,
    listPayrollHistoryValidation,
    detailPayrollHistoryValidation,
    registerPayrollPaymentValidation
}