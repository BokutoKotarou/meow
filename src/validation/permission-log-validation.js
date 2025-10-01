const listLogPermissionValidation = {
    type: "object",
    properties: {
        q: { type: "string", default: null, nullable: true },
        corporate_id: {
            type: "string",
            maxLength: 50,
            default: null,
            nullable: true
        },
        start_date: { type: "string", format: "date-time" },
        end_date: { type: "string", format: "date-time" },
        order_by: {
            type: "string",
            enum: ["created_at", "employee_name"],
            default: "created_at"
        },
        order_type: { type: "string", enum: ["asc", "desc"], default: "asc" },
        page: { type: "number", default: 1 },
        limit: { type: "number", default: 10 }
    },
    required: ["start_date", "end_date", "page", "limit"],
    additionalProperties: false
};

export { listLogPermissionValidation };
