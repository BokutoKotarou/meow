import { parseISO, addHours, formatISO } from "date-fns";
import axios from "axios";
import { validate } from "../validation/validation.js";
import { getLiveAttendanceValidation, listAttendanceValidation, listAttendanceByCorporateValidation } from "../validation/attendance-validation.js";
import { prismaClient } from "../application/database.js";
import { ResponseError } from "../response/response-error.js";
import { ResponseSuccessDetail, ResponseSuccessList } from "../response/response-success.js";
import { createLog, getId, findUserData, findWebhookSettingCorporate, generateKey, sendTelegramMessage } from "../middleware/custom-function-middleware.js";
import { createSignatureString, releaseSignatureString } from "../middleware/secure-secret-middleware.js";

const getLiveAttendance = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);

        if (!userData.success) throw new ResponseError(504, "user data not found, try again");

        request.corporate_id = userData.data.corporate_id;

        // bukan admin maka throw
        if (userData.data.employees.department_id !== "1") throw new ResponseError(504, "Only Management Can do this");
    }

    let newRequest = {
        corporate_id: request.corporate_id,
        start_date: request.start_date,
        end_date: request.end_date
    };

    const validatedData = validate(getLiveAttendanceValidation, newRequest);

    const startDateUtc = parseISO(validatedData.start_date); // UTC
    const endDateUtc = parseISO(validatedData.end_date); // UTC

    // Konversi UTC ke GMT+7
    const startDateGmt7 = addHours(startDateUtc, 7);
    const endDateGmt7 = addHours(endDateUtc, 7);

    // Format ulang jika provider butuh format string tertentu
    // const formattedStartDate = startDateGmt7.toISOString();
    // const formattedEndDate = endDateGmt7.toISOString();

    try {
        const deviceData = await prismaClient.devices.findFirst({
            where: {
                corporate_id: validatedData.corporate_id
            }
        });

        if (!deviceData) throw new Error(`Device data not found`);

        const cloud_id = deviceData.code;
        const encrypted_auth_code = deviceData.auth_code;

        const decrypt_auth_code = releaseSignatureString(encrypted_auth_code, process.env.SIGNATURE_TOKEN_SECRET);

        const trans_id = getId();
        const postRequestData = {
            trans_id: trans_id,
            cloud_id: cloud_id,
            start_date: new Date(startDateGmt7).toISOString().split("T")[0], // Format YYYY-MM-DD
            end_date: new Date(endDateGmt7).toISOString().split("T")[0] // Format YYYY-MM-DD
        };

        try {
            const getLiveData = await axios.post(`${process.env.URL_PROVIDER_PATH}${process.env.URL_PROVIDER_GETATTLOG}`, postRequestData, {
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${decrypt_auth_code}`
                }
            });

            if (getLiveData.status >= 200 && getLiveData.status < 300) {
                return ResponseSuccessDetail(getLiveData.data.data, trans_id);
            } else {
                throw new Error(`Fail get live attendance data`);
            }
        } catch (error) {
            throw new Error(error.message);
        }
    } catch (er) {
        const requestId = getId();
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "getLiveAttendance", er.message);
        return createErrorLog;
    }
};

const listAttendance = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const newRequest = {
        q: request.q || null,
        start_date: request.start_date || null,
        end_date: request.end_date || null,
        corporate_id: request.corporate_id || null,
        order_by: request.order_by || "created_at",
        order_type: request.order_type || "asc",
        page: parseInt(request.page) || 1,
        limit: parseInt(request.limit) || 10
    };

    const validatedData = validate(listAttendanceValidation, newRequest);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);

        if (!userData.success) throw new Error(`Not found ${userData.message}`);

        validatedData.corporate_id = userData.data.corporate_id;

        if (userData.data.employees.department_id !== "1") {
            validatedData.employee_id = userData.data.employee_id;
        }
    }

    const skip = (validatedData.page - 1) * validatedData.limit;

    const filters = [];

    if (validatedData.employee_id) {
        filters.push({
            employee_id: validatedData.employee_id
        });
    }

    if (validatedData.corporate_id) {
        filters.push({
            corporate_id: validatedData.corporate_id
        });
    }

    if (validatedData.q !== null) {
        filters.push({
            name: { contains: validatedData.q }
        });
    }

    const startDateUtc = parseISO(validatedData.start_date);
    const endDateUtc = parseISO(validatedData.end_date);

    filters.push({
        check_in: {
            gte: new Date(startDateUtc),
            lte: new Date(endDateUtc)
        }
    });

    const countData = await prismaClient.attendances.count({
        where: {
            AND: filters
        }
    });

    if (countData === 0) throw new ResponseError(403, `No data found`);

    try {
        let orderByClause;

        switch (validatedData.order_by) {
            case "created_at":
            case "check_in":
            case "check_out":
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
            case "employee_roles":
                orderByClause = {
                    employees: {
                        roles: {
                            name: validatedData.order_type.toLowerCase()
                        }
                    }
                };
                break;
            case "employee_departments":
                orderByClause = {
                    employees: {
                        departments: {
                            name: validatedData.order_type.toLowerCase()
                        }
                    }
                };
                break;
            default:
                throw new Error("Invalid order_by value");
        }

        const attendanceData = await prismaClient.attendances.findMany({
            where: {
                AND: filters
            },
            take: validatedData.limit,
            skip: skip,
            select: {
                attendance_id: true,
                employee_id: true,
                check_in: true,
                check_out: true,
                employees: {
                    select: {
                        nick_name: true,
                        departments: {
                            select: {
                                name: true
                            }
                        },
                        roles: {
                            select: {
                                name: true
                            }
                        }
                    }
                },
                corporates: {
                    select: {
                        code: true,
                        name: true
                    }
                }
            },
            orderBy: orderByClause
        });

        if (attendanceData.length === 0) throw new Error(`No data found`);

        const requestId = getId();
        const paging = {
            page: validatedData.page,
            total_data: countData,
            total_page: Math.ceil(countData / validatedData.limit)
        };

        return ResponseSuccessList(attendanceData, paging, requestId);
    } catch (er) {
        const requestId = getId();
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "listAttendance", er.message);
        return createErrorLog;
    }
};

const listAttendanceByCorporates = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const newRequest = {
        q: request.q || null,
        start_date: request.start_date || null,
        end_date: request.end_date || null,
        corporate_id: request.corporate_id || null,
        order_by: request.order_by || "created_at",
        order_type: request.order_type || "asc",
        page: parseInt(request.page) || 1,
        limit: parseInt(request.limit) || 10
    };

    const validatedData = validate(listAttendanceByCorporateValidation, newRequest);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);
        if (!userData.success) throw new Error(`Not found ${userData.message}`);
        validatedData.corporate_id = userData.data.corporate_id;
        if (userData.data.employees.department_id !== "1") {
            validatedData.employee_id = userData.data.employee_id;
        }
    }

    const skip = (validatedData.page - 1) * validatedData.limit;
    const startDate = parseISO(validatedData.start_date);
    const endDate = parseISO(validatedData.end_date);

    try {
        // Ambil semua users pada corporate_id, status ACTIVE, dan relasi employees
        const allUsers = await prismaClient.users.findMany({
            where: {
                corporate_id: validatedData.corporate_id,
                status: "ACTIVE",
                ...(validatedData.employee_id && { employee_id: validatedData.employee_id }),
                ...(validatedData.q && {
                    OR: [
                        { employees: { full_name: { contains: validatedData.q, mode: 'insensitive' } } },
                        { employees: { nick_name: { contains: validatedData.q, mode: 'insensitive' } } }
                    ]
                })
            },
            select: {
                employee_id: true,
                employees: {
                    select: {
                        employee_id: true,
                        nick_name: true,
                        departments: { select: { name: true } },
                        roles: { select: { name: true } }
                    }
                }
            }
        });

        // Filter hanya user yang punya relasi employees
        const filteredUsers = allUsers.filter(u => u.employees);

        // Generate array tanggal berdasarkan tanggal kerja (GMT+7)
        const { format, differenceInHours, addHours } = await import('date-fns');
        let dates = [];
        
        // Konversi UTC ke GMT+7 untuk menentukan tanggal kerja
        const startDateGmt7 = addHours(startDate, 7);
        const endDateGmt7 = addHours(endDate, 7);
        
        // Hitung selisih jam antara start_date dan end_date dalam GMT+7
        const hoursDiff = differenceInHours(endDateGmt7, startDateGmt7);
        
        // Jika rentang waktu <= 24 jam, maka ini adalah 1 hari kerja
        if (hoursDiff <= 24) {
            // Ambil tanggal dari start_date GMT+7 sebagai tanggal kerja
            const workDate = format(startDateGmt7, 'yyyy-MM-dd');
            dates.push(workDate);
        } else {
            // Jika rentang > 24 jam, generate range tanggal dalam GMT+7
            const { addDays, isAfter, startOfDay } = await import('date-fns');
            let current = startOfDay(startDateGmt7);
            let end = startOfDay(endDateGmt7);
            while (!isAfter(current, end)) {
                dates.push(format(current, 'yyyy-MM-dd'));
                current = addDays(current, 1);
            }
        }

        // Ambil semua attendance pada rentang tanggal untuk semua employee
        const employeeIds = filteredUsers.map(u => u.employee_id).filter(Boolean);
        const attendanceList = await prismaClient.attendances.findMany({
            where: {
                employee_id: { in: employeeIds },
                check_in: {
                    gte: new Date(startDate),
                    lte: new Date(endDate)
                }
            },
            select: {
                attendance_id: true,
                employee_id: true,
                check_in: true,
                check_out: true
            }
        });

        // Ambil data corporate
        const corporate = await prismaClient.corporates.findUnique({
            where: { corporate_id: validatedData.corporate_id },
            select: { name: true, code: true }
        });

        // Gabungkan data employee x tanggal
        const result = [];
        for (const u of filteredUsers) {
            const emp = u.employees;
            for (const date of dates) {
                // cari attendance pada tanggal tsb (cek_in di rentang date 00:00:00 s/d 23:59:59 GMT+7)
                const attendance = attendanceList.find(a => {
                    if (!a.check_in) return false;
                    // check_in asumsikan UTC, convert ke GMT+7, lalu bandingkan tanggal
                    const checkInGmt7 = addHours(a.check_in, 7);
                    return a.employee_id === u.employee_id && format(checkInGmt7, 'yyyy-MM-dd') === date;
                });
                result.push({
                    attendance_id: attendance?.attendance_id || null,
                    employee_id: emp?.employee_id || null,
                    date,
                    check_in: attendance?.check_in || null,
                    check_out: attendance?.check_out || null,
                    employees: {
                        nick_name: emp?.nick_name || null,
                        departments: {
                            name: emp?.departments?.name || null
                        },
                        roles: {
                            name: emp?.roles?.name || null
                        }
                    },
                    corporates: {
                        name: corporate?.name || null,
                        code: corporate?.code || null
                    }
                });
            }
        }

        // Pagination manual setelah mapping
        const totalData = result.length;
        const paginated = result.slice(skip, skip + validatedData.limit);
        const pageInfo = {
            page: validatedData.page,
            total_data: totalData,
            total_page: Math.ceil(totalData / validatedData.limit)
        };

        const requestId = getId();
        return {
            code: 0,
            message: "Success",
            requestId,
            data: paginated,
            pageInfo
        };
    } catch (err) {
        const requestId = getId();
        const createErrorLog = await createLog(
            requestId,
            validatedData,
            "ERROR",
            userId,
            "listAttendanceByCorporates",
            err.message
        );
        return createErrorLog;
    }
};

export default {
    getLiveAttendance,
    listAttendance,
    listAttendanceByCorporates
};
