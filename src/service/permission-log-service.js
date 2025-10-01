import { parseISO, addHours, formatISO } from "date-fns";
import { validate } from "../validation/validation.js";
import { listLogPermissionValidation } from "../validation/permission-log-validation.js";
import { prismaClient } from "../application/database.js";
import { ResponseError } from "../response/response-error.js";
import { ResponseSuccessDetail, ResponseSuccessList } from "../response/response-success.js";
import { createLog, getId, findUserData } from "../middleware/custom-function-middleware.js";

const listLogPermission = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    // console.log(userAuth);

    const newRequest = {
        q: request.q || null,
        page: parseInt(request.page) || 1,
        limit: parseInt(request.limit) || 10,
        corporate_id: request.corporate_id || null,
        start_date: request.start_date || null,
        end_date: request.end_date || null,
        order_by: request.order_by || "created_at",
        order_type: request.order_type || "asc"
    };

    const validatedData = validate(listLogPermissionValidation, newRequest);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);

        // console.log(userData);

        if (!userData.success) throw new ResponseError(504, userData.message);

        validatedData.corporate_id = userData.data.corporate_id;

        if (userData.data.employees.department_id !== "1") {
            validatedData.employee_id = userData.data.employee_id;
        }
    }

    const skip = (validatedData.page - 1) * validatedData.limit;

    const filters = [];

    if (validatedData.employee_id && validatedData.employee_id !== null) {
        filters.push({
            employee_id: validatedData.employee_id
        });
    }

    if (validatedData.corporate_id && validatedData.corporate_id !== null) {
        filters.push({
            corporate_id: validatedData.corporate_id
        });
    }

    if (validatedData.q !== null) {
        filters.push({
            employees: {
                nick_name: { contains: validatedData.q }
            }
        });
    }

    const startDateUtc = parseISO(validatedData.start_date);
    const endDateUtc = parseISO(validatedData.end_date);

    filters.push({
        created_at: {
            gte: new Date(startDateUtc),
            lte: new Date(endDateUtc)
        }
    });

    // console.log(filters);

    const countData = await prismaClient.permission_logs.count({
        where: {
            AND: filters
        }
    });

    if (countData === 0) throw new ResponseError(403, `No data found`);

    try {
        let orderByClause;

        switch (validatedData.order_by) {
            case "created_at":
                orderByClause = {
                    [validatedData.order_by]: validatedData.order_type.toLowerCase()
                };
                break;
            case "employee_name":
                orderByClause = {
                    employees: {
                        nick_name: validatedData.order_type.toLowerCase()
                    }
                };
                break;
            default:
                throw new Error("Invalid order_by value");
        }

        const permissionLogData = await prismaClient.permission_logs.findMany({
            where: {
                AND: filters
            },
            take: validatedData.limit,
            skip: skip,
            select: {
                permission_log_id: true,
                report_date: true,
                created_at: true,
                late_qty: true,
                permission_qty: true,
                employees: {
                    select: {
                        employee_id: true,
                        nick_name: true,
                        departments: {
                            select: {
                                department_id: true,
                                name: true
                            }
                        },
                        roles: {
                            select: {
                                role_id: true,
                                name: true
                            }
                        }
                    }
                },
                corporates: {
                    select: {
                        corporate_id: true,
                        name: true,
                        code: true
                    }
                }
            },
            orderBy: orderByClause
        });

        if (permissionLogData.length === 0) throw new Error(`No data found`);

        const requestId = getId();
        const paging = {
            page: validatedData.page,
            total_data: countData,
            total_page: Math.ceil(countData / validatedData.limit),
            validatedData: validatedData
        };

        return ResponseSuccessList(permissionLogData, paging, requestId);
    } catch (er) {
        const requestId = getId();
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "listLogPermission", er.message);
        return createErrorLog;
    }
};

export default {
    listLogPermission
};
