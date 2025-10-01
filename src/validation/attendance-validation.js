const getLiveAttendanceValidation = {
    type: "object",
    properties: {
        start_date: { type: "string", format: "date-time" },
        end_date: { type: "string", format: "date-time" },
        corporate_id: { type: "string", maxLength: 50 }
    },
    required: ["corporate_id", "start_date", "end_date"],
    additionalProperties: false
};

const listAttendanceValidation = {
    type: "object",
    properties: {
        start_date: { type: "string", format: "date-time" },
        end_date: { type: "string", format: "date-time" },
        q: { type: "string", default: null, nullable: true },
        order_by: {
            type: "string",
            enum: ["created_at", "check_in", "check_out", "employee_name", "employee_roles", "employee_departments"],
            default: "created_at"
        },
        order_type: { type: "string", enum: ["asc", "desc"], default: "asc" },
        page: { type: "number", default: 1 },
        limit: { type: "number", default: 10 },
        corporate_id: {
            type: "string",
            maxLength: 50,
            default: null,
            nullable: true
        }
    },
    required: ["start_date", "end_date", "page", "limit"],
    additionalProperties: false
};

const listAttendanceByCorporateValidation = {
    type: "object",
    properties: {
        start_date: { type: "string", format: "date-time" },
        end_date: { type: "string", format: "date-time" },
        q: { type: "string", default: null, nullable: true },
        order_by: {
            type: "string",
            enum: ["created_at", "check_in", "check_out", "employee_name", "employee_roles", "employee_departments"],
            default: "created_at"
        },
        order_type: { type: "string", enum: ["asc", "desc"], default: "asc" },
        page: { type: "number", default: 1 },
        limit: { type: "number", default: 10 },
        corporate_id: { type: "string", maxLength: 50 }
    },
    required: ["start_date", "end_date", "page", "limit", "corporate_id"],
    additionalProperties: false
};

export { getLiveAttendanceValidation, listAttendanceValidation, listAttendanceByCorporateValidation };
