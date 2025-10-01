import { parseISO, addHours, formatISO } from "date-fns";
import { validate } from "../validation/validation.js";
import {
    registerPayrollEmployeeValidation,
    updatePayrollEmployeeValidation,
    listPayrollEmployeeValidation,
    detailPayrollEmployeeValidation,
    registerPayrollHistoryValidation,
    generatePayrollHistoryValidation,
    listPayrollHistoryValidation,
    updatePayrollHistoryValidation,
    detailPayrollHistoryValidation,
    registerPayrollPaymentValidation,

} from "../validation/payroll-validation.js";
import { prismaClient } from "../application/database.js";
import { ResponseError } from "../response/response-error.js";
import { ResponseSuccessDetail, ResponseSuccessList } from "../response/response-success.js";
import { createLog, getId, generateKey, findUserData, validateDynamicRequiredFields, generateUniqueCodeYMDT } from "../middleware/custom-function-middleware.js";
import { tr } from "date-fns/locale";
import { salary_types } from "@prisma/client";
import { start } from "repl";

const registerPayrollEmployee = async (userAuth, request) => {
    let userId    = userAuth.userId;
    let userType  = userAuth.userType;

    const validatedData = validate(registerPayrollEmployeeValidation, request);
    if (userType === "CLIENT") {
        const userData = await findUserData(userId);

        if (!userData.success) throw new ResponseError(504, userData.message);

        validatedData.corporate_id = userData.data.corporate_id;

        if (userData.data.employees.department_id !== "1") throw new ResponseError(403, `HR only`);
    } else {
        if (!validatedData.corporate_id) throw new ResponseError(400, "Corporate id is required");
        if (validatedData.corporate_id === null) throw new ResponseError(400, "Corporate id is required");
    }

    const filter = [];

    filter.push({
        corporate_id: validatedData.corporate_id
    });

    filter.push({
        employee_id: validatedData.employee_id
    });
    const checkPayrollEmployee = await prismaClient.payroll_employees.findFirst({
        where: {
            AND: filter
        }
    });
    if (checkPayrollEmployee) throw new ResponseError(400, "Payroll employee already exists");
    
    const payrolEmployeeId = getId();

    const createData = {
        employee_id : validatedData.employee_id,
        corporate_id : validatedData.corporate_id,
        basic_salary : validatedData.basic_salary,
        salary_type : validatedData.salary_type,
        old_age_security_benefits : validatedData.old_age_security_benefits,
        meal_allowance_type : validatedData.meal_allowance_type,
        meal_allowance : validatedData.meal_allowance,
        transportation_allowance : validatedData.transportation_allowance,
        fixed_allowance : validatedData.fixed_allowance,
        position_allowance : validatedData.position_allowance,
        attendance_incentive : validatedData.attendance_incentive,
        overtime_pay : validatedData.overtime_pay,
        overtime_status : validatedData.overtime_status,
        payroll_employee_id: payrolEmployeeId,
        created_by: userId,
        updated_by: userId
    }

    const createDataPayrollBank = {
        payroll_bank_id       : getId(),
        payroll_employee_id   : payrolEmployeeId,
        bank_id               : validatedData.bank_account.bank_id,
        account_number        : validatedData.bank_account.account_number,
        account_name          : validatedData.bank_account.account_name,
        created_by            : userId,
        updated_by            : userId,
    }

    try {
        const prosessCreatePayrollEmployee = await prismaClient.$transaction(async (prisma) => {
            const createPayrollEmployee = await prisma.payroll_employees.create({
                data: createData
            });

            if (!createPayrollEmployee) throw new ResponseError(500, "Failed to create payroll employee");

            const createPayrollBank = await prisma.payroll_bank.create({
                data: createDataPayrollBank
            });
            if (!createPayrollBank) throw new ResponseError(500, "Failed to create payroll bank");

            createPayrollEmployee.payroll_bank = createPayrollBank;
            return createPayrollEmployee;
        });
        if  (prosessCreatePayrollEmployee) {
            const requestId = getId();
            return ResponseSuccessDetail(prosessCreatePayrollEmployee, requestId);
        } else {
            throw new ResponseError(500, "Failed to create payroll employee");
        }
    } catch (error) {
        const requestId = getId();
        const createErrorLog = await createLog(
            requestId,
            validatedData,
            "ERROR",
            userId,
            "createPayrollEmployee",
            error.message
        )
        return createErrorLog;
    }
}

const updatePayrollEmployee = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const validatedData = validate(updatePayrollEmployeeValidation, request);
    if (userType === "CLIENT") {
        const userData = await findUserData(userId);
        if (!userData.success) throw new ResponseError(504, userData.message);
        validatedData.corporate_id = userData.data.corporate_id;
        if (userData.data.employees.department_id!== "1") throw new ResponseError(403, `HR only`);
    } else {
        if (!validatedData.corporate_id) throw new ResponseError(400, "Corporate id is required");
        if (validatedData.corporate_id === null) throw new ResponseError(400, "Corporate id is required");
    }

    const filter = [];
    if (validatedData.corporate_id && validatedData.corporate_id !== null) {
        filter.push({
            corporate_id: validatedData.corporate_id
        });
    }
    filter.push({
        payroll_employee_id: validatedData.payroll_employee_id
    });
    const checkPayrollEmployee = await prismaClient.payroll_employees.findFirst({
        where: {
            AND: filter
        }
    })
    if (!checkPayrollEmployee) throw new ResponseError(404, "Payroll employee not found");

    const updateData = {
        basic_salary : validatedData.basic_salary,
        salary_type : validatedData.salary_type,
        old_age_security_benefits : validatedData.old_age_security_benefits,
        meal_allowance_type : validatedData.meal_allowance_type,
        meal_allowance : validatedData.meal_allowance,
        transportation_allowance : validatedData.transportation_allowance,
        fixed_allowance : validatedData.fixed_allowance,
        position_allowance : validatedData.position_allowance,
        attendance_incentive : validatedData.attendance_incentive,
        overtime_pay : validatedData.overtime_pay,
        overtime_status : validatedData.overtime_status,
        updated_by: userId
    }

    const updateDataBank = {
        bank_id               : validatedData.bank_account.bank_id,
        account_number        : validatedData.bank_account.account_number,
        account_name          : validatedData.bank_account.account_name,
    }

    try {
        const prosessUpdatePayrollEmployee = await prismaClient.$transaction(async (prisma) => {
            const updatePayrollEmployee = await prisma.payroll_employees.update({
                where: {
                    payroll_employee_id: validatedData.payroll_employee_id
                },
                data: updateData
            });
            if (!updatePayrollEmployee) throw new ResponseError(404, "Failed to update payroll employee");

            const updatePayrollBank = await prisma.payroll_bank.update({
                where: {
                    payroll_bank_id: validatedData.bank_account.payroll_bank_id
                },
                data: updateDataBank
            });
            if (!updatePayrollBank) throw new ResponseError(404, "Failed to update payroll bank");
            updatePayrollEmployee.payroll_bank = updatePayrollBank;
            return updatePayrollEmployee;
        })
        if (prosessUpdatePayrollEmployee) {
            const requestId = getId();
            return ResponseSuccessDetail(prosessUpdatePayrollEmployee, requestId);
        } else {
            throw new ResponseError(404, "Failed to update payroll employee");
        }
    } catch (error) {
        const requestId = getId();
        const createErrorLog = await createLog(
            requestId,
            validatedData,
            "ERROR",
            userId,
            "updatePayrollEmployee",
            error.message
        )
        return createErrorLog;
    }
}

const listPayrollEmployee = async (userAuth, request) => {
    let userId    = userAuth.userId;
    let userType  = userAuth.userType;

    const newRequest = {
        q: request.q || null,
        page: parseInt(request.page) || 1,
        limit: parseInt(request.limit) || 10
    };

    const validatedData = validate(listPayrollEmployeeValidation, newRequest);
    if (userType === "CLIENT") {
        const userData = await findUserData(userId);
        if (!userData.success) throw new ResponseError(504, userData.message);
        validatedData.corporate_id = userData.data.corporate_id;
    } else {
        if (!validatedData.corporate_id) throw new ResponseError(400, "Corporate id is required");
        if (validatedData.corporate_id === null) throw new ResponseError(400, "Corporate id is required");
    }

    const skip = (validatedData.page - 1) * validatedData.limit;
    const filter = [];
    if (validatedData.corporate_id && validatedData.corporate_id!== null) {
        filter.push({
            corporate_id: validatedData.corporate_id
        });
    }
    if (validatedData.employee_id && validatedData.employee_id!== null) {
        filter.push({
            employee_id: validatedData.employee_id
        })
    }
    if (validatedData.q!== null) {
        filter.push({
            name: { contains: validatedData.q }
        });
    }

    const countData = await prismaClient.payroll_employees.count({
        where: {
            AND: filter
        }
    })

    if (countData === 0) throw new ResponseError(404, "Payroll employee not found");

    try {
        const listData = await prismaClient.payroll_employees.findMany({
            where: {
                AND: filter
            },
            skip: skip,
            take: validatedData.limit,
            orderBy: {
                created_at: "desc"
            }
        })
        if (!listData) throw new Error("Belum ada permission deduction type yang terdaftar");
        const requestId = getId();
        const paging = {
            page: validatedData.page,
            limit: validatedData.limit,
            total: countData
        }
        return ResponseSuccessList(listData, paging, requestId);
    } catch (error) {
        const requestId = getId();
        const createErrorLog = await createLog(
            requestId,
            validatedData,
            "ERROR",
            userId,
            "listPayrollEmployee",
            error.message
        )
        return createErrorLog;
    }
}

const registerPayrollHistory = async (userAuth, request) => {
    let userId            = userAuth.userId;
    let userType          = userAuth.userType;
    const validatedData   = validate(detailPayrollEmployeeValidation, request);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);
        if (!userData.success) throw new ResponseError(504, userData.message);
        validatedData.corporate_id = userData.data.corporate_id;
    } else {
        if (!validatedData.corporate_id) throw new ResponseError(400, "Corporate id is required");
        if (validatedData.corporate_id === null) throw new ResponseError(400, "Corporate id is required");
    }
    const filter = [];
    if (validatedData.corporate_id && validatedData.corporate_id!== null) {
        filter.push({
            corporate_id: validatedData.corporate_id
        });
    }
    filter.push({
        payroll_employee_id: validatedData.payroll_employee_id
    });
    const checkPayrollEmployee = await prismaClient.payroll_history.findFirst({
        where: {
            AND: filter
        }
    })
    if (!checkPayrollEmployee) throw new ResponseError(404, "Payroll employee not found");
    const createData = {
        ...validatedData,
        payroll_history_id: getId(),
        created_by: userId,
        updated_by: userId
    }

    try {
        const prosessCreatePayrollHistory = await prismaClient.$transaction(async (prisma) => {
            const createPayrollHistory = await prisma.payroll_history.create({
                data: createData
            });
            if (!createPayrollHistory) throw new Error("Failed to create payroll history");
            return createPayrollHistory;
        });
        if (!prosessCreatePayrollHistory) throw new Error("Failed to create payroll history");

        const requestId = getId();
        return ResponseSuccessDetail(prosessCreatePayrollHistory, requestId);
    } catch (error) {
        const requestId = getId();
        const createErrorLog = await createLog(
            requestId,
            validatedData,
            "ERROR",
            userId,
            "registerPayrollHistory",
            error.message
        )
        return createErrorLog;
    }
}

const detailPayrollEmployee = async (userAuth, reqQuery, reqParams) => {
    let userId            = userAuth.userId;
    let userType          = userAuth.userType;

    const validatedData   = validate(detailPayrollEmployeeValidation, reqQuery);
    if (userType === "CLIENT") {
        const userData = await findUserData(userId);
        if (!userData.success) throw new ResponseError(504, userData.message);
        validatedData.corporate_id = userData.data.corporate_id;
    } else {
        if (!validatedData.corporate_id) throw new ResponseError(400, "Corporate id is required");
        if (validatedData.corporate_id === null) throw new ResponseError(400, "Corporate id is required");
    }

    const filter = [];
    if (validatedData.corporate_id && validatedData.corporate_id!== null) {
        filter.push({
            corporate_id: validatedData.corporate_id
        });
    }
    if (validatedData.payroll_employee_id && validatedData.payroll_employee_id!== null) {
        filter.push({
            payroll_employee_id: validatedData.payroll_employee_id
        });
    }
    if (validatedData.employee_id && validatedData.employee_id!== null) {
        filter.push({
            employee_id: validatedData.employee_id
        });
    }
    if (validatedData.user_id && validatedData.user_id!== null) {
        filter.push({
            employees : {
                users: {
                    some : {
                        user_id: validatedData.user_id
                    }
                }
            }
        });
    }
    console.log(filter);
    const checkPayrollEmployee = await prismaClient.payroll_employees.findFirst({
        where: {
            AND: filter
        },
        include: {
            employees: {
                select: {
                    employee_id : true,
                    full_name : true,
                    nick_name : true,
                    id_type : true,
                    status : true,
                    hire_date : true,
                    departments: {
                        select: {
                            department_id: true,
                            name: true,
                            code: true,
                        }
                    },
                    users: {
                        select: {
                            user_id: true,
                        }
                    },
                    roles : {
                        select: {
                            role_id: true,
                            name: true
                        }
                    }
                }
            },
            payroll_bank: {
                select: {
                    payroll_bank_id: true,
                    bank_id: true,
                    account_number: true,
                    account_name: true
                }
            },

        }
    })
    if (!checkPayrollEmployee) throw new ResponseError(404, "Payroll employee not found");

    return ResponseSuccessDetail(checkPayrollEmployee);
}

const listPayrollHistory = async (userAuth, request) => {
    let userId            = userAuth.userId;
    let userType          = userAuth.userType;

    const newRequest = {
        q: request.q || null,
        page: parseInt(request.page) || 1,
        limit: parseInt(request.limit) || 10,
        start_date: request.start_date || null,
        end_date: request.end_date || null,
        process_status : request.process_status || undefined
    };

    const validatedData   = validate(listPayrollHistoryValidation, newRequest);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);
        if (!userData.success) throw new ResponseError(504, userData.message);
        validatedData.corporate_id = userData.data.corporate_id;
    } else {
        if (!validatedData.corporate_id) throw new ResponseError(400, "Corporate id is required");
        if (validatedData.corporate_id === null) throw new ResponseError(400, "Corporate id is required");
    }

    const skip = (validatedData.page - 1) * validatedData.limit;
    const filter = [];
    if (validatedData.corporate_id && validatedData.corporate_id!== null) {
        filter.push({
            corporate_id: validatedData.corporate_id
        });
    }
    if (validatedData.q!== null) {
        filter.push({
            employees : {
                full_name : { contains: validatedData.q }
            }
        });
    }
    if (validatedData.start_date && validatedData.start_date !== null && validatedData.end_date && validatedData.end_date !== null) {
        // Konversi ke format tanggal saja (tanpa waktu)
        const startDate = parseISO(validatedData.start_date);
        const endDate = parseISO(validatedData.end_date);
        
        filter.push({
            OR: [
                {
                    payroll_start_date: {
                        gte: new Date (startDate),
                        lte: new Date (endDate)
                    }
                },
                {
                    payroll_end_date: {
                        gte: new Date (startDate),
                        lte: new Date (endDate)
                    }
                }
            ]
        })
    }
    if (validatedData.process_status && validatedData.process_status !== null) {
        filter.push({
            process_status: validatedData.process_status
        })
    }

    const countData = await prismaClient.payroll_history.count({
        where: {
            AND: filter
        }
    })
    if (countData === 0) throw new ResponseError(404, "Payroll history not found");

    try {
        const listData = await prismaClient.payroll_history.findMany({
            where: {
                AND: filter
            },
            skip: skip,
            take: validatedData.limit,
            orderBy: {
                created_at: "desc"
            },
            select : {
                payroll_history_id : true,
                payroll_employee_id : true,
                payroll_start_date : true,
                payroll_end_date : true,
                employee_id : true,
                basic_salary : true,
                position_allowance : true,
                transportation_allowance : true,
                fixed_allowance : true,
                meal_allowance : true,
                overtime_pay : true,
                attendance_incentive : true,
                monthly_bonus : true,
                reward_bonus : true,
                basic_salary_deduction : true,
                meal_deduction : true,
                transportation_deduction : true,
                loan_deduction : true,
                cooperative_deduction : true,
                other_deduction : true,
                total_basic_salary : true,
                total_overtime_salary : true,
                total_bonus : true,
                total_deduction : true,
                grand_total : true,
                payroll_date : true,
                overall_status : true,
                process_status : true,
                total_paid : true,
                total_unpaid : true,
                leave_total : true,
                workig_days : true,
                total_working_days : true,
                overtime_hours : true,
                print_slip : true,
                salary_type : true,
                employees: {
                    select: {
                        employee_id : true,
                        full_name : true,
                        nick_name : true,
                        id_type : true,
                        status : true,
                        department_id : true,
                        role_id : true,
                        departments: {
                            select : {
                                department_id : true,
                                name : true,
                                code : true,
                            }
                        },
                        roles : {
                            select : {
                                role_id : true,
                                name : true,
                            }
                        }
                    }
                },
                payroll_employees: {
                    select : {
                        payroll_employee_id : true,
                        employee_id : true,
                        basic_salary : true,
                        salary_type : true,
                        old_age_security_benefits : true,
                        meal_allowance_type : true,
                        meal_allowance : true,
                        transportation_allowance : true,
                        fixed_allowance : true,
                        position_allowance : true,
                        attendance_incentive : true,
                        overtime_pay : true,
                        overtime_status : true,
                    }
                }
            }
        })
        if (!listData) throw new Error("Belum ada payroll history yang terdaftar");
        const requestId = getId();
        const paging = {
            page: validatedData.page,
            limit: validatedData.limit,
            total: countData
        }
        return ResponseSuccessList(listData, paging, requestId);
    } catch (error) {
        const requestId = getId();
        const createErrorLog = await createLog(
            requestId,
            validatedData,
            "ERROR",
            userId,
            "listPayrollHistory",
            error.message
        )
        return createErrorLog;
    }
}

const updatePayrollHistory = async (userAuth, request) => {
    let userId            = userAuth.userId;
    let userType          = userAuth.userType;
    const validatedData   = validate(updatePayrollHistoryValidation, request);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);
        if (!userData.success) throw new ResponseError(504, userData.message);
        validatedData.corporate_id = userData.data.corporate_id;
    } else {
        if (!validatedData.corporate_id) throw new ResponseError(400, "Corporate id is required");
        if (validatedData.corporate_id === null) throw new ResponseError(400, "Corporate id is required");
    }

    const filter = [];
    if (validatedData.corporate_id && validatedData.corporate_id!== null) {
        filter.push({
            corporate_id: validatedData.corporate_id
        });
    }
    filter.push({
        payroll_history_id: validatedData.payroll_history_id
    });
    const checkPayrollHistory = await prismaClient.payroll_history.findFirst({
        where: {
            AND: filter
        }
    })
    if (!checkPayrollHistory) throw new ResponseError(404, "Payroll history not found");

    const updateData = {
       ...validatedData,
        updated_by: userId
    }

    if (validatedData?.total_unpaid && validatedData?.total_unpaid > 0) {
        updateData.process_status = "PARTIAL";
        updateData.overall_status = "PROCESS";
    }

    try {
        const prosessUpdatePayrollHistory = await prismaClient.$transaction(async (prisma) => {
            const updatePayrollHistory = await prisma.payroll_history.update({
                where: {
                    payroll_history_id: validatedData.payroll_history_id
                },
                data: updateData
            });
            if (!updatePayrollHistory) throw new ResponseError(404, "Failed to update payroll history");
            return updatePayrollHistory;
        })
        if (prosessUpdatePayrollHistory) {
            const requestId = getId();
            return ResponseSuccessDetail(prosessUpdatePayrollHistory, requestId);
        } else {
            throw new ResponseError(404, "Failed to update payroll history");
        }
    } catch (error) {
        const requestId = getId();
        const createErrorLog = await createLog(
            requestId,
            validatedData,
            "ERROR",
            userId,
            "updatePayrollHistory",
            error.message
        )
        return createErrorLog;
    }
}

const generatePayrollEmployee = async (userAuth, request) => {
    const userId    = userAuth.userId;
    const userType  = userAuth.userType;

    const validatedData = validate(generatePayrollHistoryValidation, request);
    if (userType === "CLIENT") {
        const userData = await findUserData(userId);
        if (!userData.success) throw new ResponseError(504, userData.message);
        validatedData.corporate_id = userData.data.corporate_id;
    } else {
        if (!validatedData.corporate_id) throw new ResponseError(400, "Corporate id is required");
        if (validatedData.corporate_id === null) throw new ResponseError(400, "Corporate id is required");
    }

    validatedData.employee_status = "RESIGN";

    const filterPayrollHistory = [];
    if (validatedData.corporate_id && validatedData.corporate_id !== null) {
        filterPayrollHistory.push({
            corporate_id: validatedData.corporate_id
        })
    }
    if (validatedData.start_date && validatedData.end_date !== null) {
        filterPayrollHistory.push({
            OR: [
                {
                    payroll_start_date: {
                        gte: validatedData.start_date,
                        lte: validatedData.end_date
                    }
                },
                {
                    payroll_end_date: {
                        gte: validatedData.start_date,
                        lte: validatedData.end_date
                    }
                }
            ]
        })
    }
    const checkPayrollHistory = await prismaClient.payroll_history.count({
        where: {
            AND: filterPayrollHistory
        }
    })

    if (checkPayrollHistory > 0) throw new ResponseError(400, "Payroll history already generated");

    const filter = [];
    if (validatedData.corporate_id && validatedData.corporate_id!== null) {
        filter.push({
            corporate_id: validatedData.corporate_id
        });
    }
    if (validatedData.salary_type && validatedData.salary_type!== null) {
        filter.push({
            salary_type: validatedData.salary_type
        });
    }
    if (validatedData.employee_status && validatedData.employee_status!== null) {
        filter.push({
            employees : {
                is: {
                    NOT: {
                        status: validatedData.employee_status
                    }
                }
            }
        });
    }

    const checkPayrollEmployee = await prismaClient.payroll_employees.count({
        where: {
            AND: filter
        }
    })
    if (checkPayrollEmployee === 0) throw new ResponseError(404, "Payroll employee not found");
    
    const totalDay            = validatedData.total_day;
    const totalHoliday        = validatedData.total_holiday;


    if (validatedData.salary_type === "MONTHLY") {
        return generatePayrollMonthly(userAuth, validatedData, filter);
    } else if (validatedData.salary_type === "WEEKLY") {
        return generatePayrollWeekly(userAuth, validatedData, filter);
    }

}

const generatePayrollWeekly = async (userAuth, validatedData, filter) => {
    let userId            = userAuth.userId;
    let userType          = userAuth.userType;

    if (validatedData.salary_type!== "WEEKLY") {
        throw new ResponseError(400, "Salary type must be weekly");
    }

    // Menghitung attendance per employee
    const startDate = validatedData.start_date;
    const endDate   = validatedData.end_date;
    const attendanceFilter = [];
    attendanceFilter.push({
        corporate_id: validatedData.corporate_id
    })
    attendanceFilter.push({
        
    })
    attendanceFilter.push({
        check_in: {
            gte: new Date(startDate),
            lte: new Date(endDate)
        }
    });

    const cleanedAttendanceFilter = attendanceFilter.filter(f => Object.keys(f).length > 0);

    const attendanceEmployeeCount = await prismaClient.attendances.groupBy({
        by: ['employee_id'],
        where: {
            AND: cleanedAttendanceFilter
        },
        _count: {
            employee_id: true
        }
    });


    // Menghitung cuti legal dan ilegal
    const leaveFilter = [];
    leaveFilter.push({
        corporate_id: validatedData.corporate_id
    })
    leaveFilter.push({
        start_date: {
            gte: new Date(startDate),
            lte: new Date(endDate)
        }
    })
    leaveFilter.push({
        status: "APPROVED"
    })

    const leaveRequestData = await prismaClient.leave_requests.findMany({
        where: {
            AND: leaveFilter
        },
        include: {
            leave_types: {
                include : {
                    leave_type_details : {
                        include : {
                            leave_deduction_types : true
                        }
                    }
                }
            },
            users: {
                include: {
                    employees: true
                }
            }
        }
    })
    
    const groupedLeaveTypeDetails = {};  // untuk menyimpan jumlah dari masing masing jenis deduction ||| meal berapa, transport berapa, basic salaray berapa
    leaveRequestData.forEach(leaveRequest => {
        const employeeId          = leaveRequest.users.employee_id;
        const start               = new Date(leaveRequest.start_date);
        const end                 = new Date(leaveRequest.end_date);
        const duration            = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
        const leaveTypes          = leaveRequest.leave_types;
        const leaveTypeDetails    = leaveTypes.leave_type_details;
        leaveTypeDetails.forEach(leaveTypeDetail => {
            const leaveDeductionTypeId = leaveTypeDetail.leave_deduction_type_id;
            const leaveDeductionTypes = leaveTypeDetail.leave_deduction_types;
            const reff_name           = leaveDeductionTypes.reff_name;
            if (!groupedLeaveTypeDetails[employeeId]) {
                groupedLeaveTypeDetails[employeeId] = {};
            }
            if (!groupedLeaveTypeDetails[employeeId][reff_name]) {
                groupedLeaveTypeDetails[employeeId][reff_name] = 0;
            }
            if (!groupedLeaveTypeDetails[employeeId]['leave_legal']) {
                groupedLeaveTypeDetails[employeeId]['leave_legal'] = 0;
            }
            groupedLeaveTypeDetails[employeeId][reff_name] += duration;
            groupedLeaveTypeDetails[employeeId]['leave_legal'] += duration;
        })
    });


    // Payroll Employee
    const totalWorkingDays    = validatedData.total_working_days;
    const payrollFilter =[];
    payrollFilter.push({
        corporate_id: validatedData.corporate_id
    })
    payrollFilter.push({
        salary_type : validatedData.salary_type
    })

    const payrollEmployeeData = await prismaClient.payroll_employees.findMany({
        where: {
            AND: filter
        },
    })

    try {
        const processGeneratePayroll = await prismaClient.$transaction(async (prisma) =>{
            const payrollResults = await Promise.all(payrollEmployeeData.map(async (payrollEmployee) => {
                const payroll_employee_id         = payrollEmployee.payroll_employee_id;
                const employee_id                 = payrollEmployee.employee_id;
                const basic_salary                = payrollEmployee.basic_salary;
                const salary_type                 = payrollEmployee.salary_type
                const old_age_security_benefits   = payrollEmployee.old_age_security_benefits
                const meal_allowance_type         = payrollEmployee.meal_allowance_type
                const meal_allowance              = payrollEmployee.meal_allowance
                const transportation_allowance    = payrollEmployee.transportation_allowance
                const fixed_allowance             = payrollEmployee.fixed_allowance
                const position_allowance          = payrollEmployee.position_allowance
                const attendance_incentive        = payrollEmployee.attendance_incentive
                const overtime_pay                = payrollEmployee.overtime_pay
                const overtime_status             = payrollEmployee.overtime_status
                const corporate_id                = payrollEmployee.corporate_id

                const filterAttendanceEmployeeCount   = attendanceEmployeeCount.find(item => item.employee_id === employee_id);
                const filterLeaveRequestCount         = groupedLeaveTypeDetails[employee_id];

                let workingDaysActiveAttendance = 0;
                if (filterAttendanceEmployeeCount && filterAttendanceEmployeeCount._count && filterAttendanceEmployeeCount._count.employee_id > 0) {
                    workingDaysActiveAttendance = filterAttendanceEmployeeCount._count.employee_id;
                }

                let basicSalaryCountDeduction = 0;
                let mealCountDeduction        = 0;
                let transportCountDeduction   = 0;
                let leaveLegalCount           = 0;

                if (filterLeaveRequestCount && filterLeaveRequestCount.basic_salary) {
                    basicSalaryCountDeduction = filterLeaveRequestCount.basic_salary;
                }
                if (filterLeaveRequestCount && filterLeaveRequestCount.meal) {
                    mealCountDeduction = filterLeaveRequestCount.meal;
                }
                if (filterLeaveRequestCount && filterLeaveRequestCount.transport) {
                    transportCountDeduction = filterLeaveRequestCount.transport;
                }
                if (filterLeaveRequestCount && filterLeaveRequestCount.leave_legal) {
                    leaveLegalCount = filterLeaveRequestCount.leave_legal;
                }

                const workingDaysActive = workingDaysActiveAttendance + leaveLegalCount
                let totalLeaveCount = leaveLegalCount;
                let workingDaysActiveABSEN = 0;
                if (workingDaysActive !== totalWorkingDays) {
                    // ada ilegal cuti
                    workingDaysActiveABSEN = totalWorkingDays - workingDaysActive;
                    basicSalaryCountDeduction += workingDaysActiveABSEN;
                    mealCountDeduction += workingDaysActiveABSEN;
                    transportCountDeduction += workingDaysActiveABSEN;
                    totalLeaveCount += workingDaysActiveABSEN;
                }

                const basicSalaryDay          = basic_salary / totalWorkingDays; // Gaji pokok perhari
                const mealAllowanceDay        = meal_allowance / totalWorkingDays; // Makanan Perhari
                const transportAllowanceDay   = transportation_allowance / totalWorkingDays; // Transport perhari

                const basicSalaryDeduction = Math.round(basicSalaryDay * basicSalaryCountDeduction);
                const mealDeduction        = Math.round(mealAllowanceDay * mealCountDeduction);
                const transportDeduction   = Math.round(transportAllowanceDay * transportCountDeduction);
                const deductionTotal       = basicSalaryDeduction + mealDeduction + transportDeduction;

                const basicSalary           = basic_salary - basicSalaryDeduction;
                const mealAllowance         = meal_allowance - mealDeduction;
                const transportAllowance    = transportation_allowance - transportDeduction;

                const totalSalary           = basic_salary + meal_allowance + transportation_allowance + position_allowance + fixed_allowance + attendance_incentive;
    
                let grandTotal            = basicSalary + mealAllowance + transportAllowance + position_allowance + fixed_allowance + attendance_incentive;
                grandTotal = Math.ceil(grandTotal / 100) * 100;

                const totalBonus    = attendance_incentive

                const insertData = {
                    payroll_history_id: getId(),
                    payroll_employee_id,
                    payroll_start_date: formatISO(startDate),
                    payroll_end_date: formatISO(endDate),
                    employee_id,
                    basic_salary,
                    position_allowance,
                    transportation_allowance,
                    fixed_allowance,
                    meal_allowance,
                    overtime_pay,
                    attendance_incentive,
                    monthly_bonus : 0,
                    reward_bonus : 0,
                    basic_salary_deduction : basicSalaryDeduction,
                    meal_deduction : mealDeduction,
                    transportation_deduction : transportDeduction,
                    loan_deduction : 0,
                    cooperative_deduction : 0,
                    other_deduction : 0,
                    total_basic_salary : basicSalary,
                    total_overtime_salary : 0,
                    total_bonus : totalBonus,
                    total_deduction : deductionTotal,
                    grand_total : grandTotal,
                    payroll_date: formatISO(startDate),
                    overall_status : "PENDING",
                    process_status : "UNPAID",
                    total_paid : 0,
                    total_salary: totalSalary,
                    total_unpaid : grandTotal,
                    leave_total : totalLeaveCount,
                    workig_days : workingDaysActiveAttendance,
                    total_working_days: totalWorkingDays,
                    workig_days : totalWorkingDays,
                    leave_ilegal_days : workingDaysActiveABSEN,
                    leave_legal_days : leaveLegalCount,
                    overtime_hours : 0,
                    salary_type,
                    corporate_id,
                    created_by: userId,
                    updated_by: userId
                }
    
                const insertPayrollHistory = await prisma.payroll_history.create({
                    data : insertData
                })

                if (!insertPayrollHistory) throw new ResponseError(500, "Failed to create data");
                return insertPayrollHistory;
            }))
            if (!payrollResults) {
                throw new Error("Failed to create Data");
            }
            return payrollResults;
        });
        if  (processGeneratePayroll) {
            const requestId = getId();
            return ResponseSuccessDetail(processGeneratePayroll, requestId);
        } else {
            throw new ResponseError(500, "Failed to create Data");
        }
    } catch (error) {
        const requestId = getId();
        const createErrorLog = await createLog(
            requestId,
            validatedData,
            "ERROR",
            userId,
            "generatePayrollEmployee",
            error.message
        )
        return createErrorLog;
    }

}

const generatePayrollMonthly = async (userAuth, validatedData, filter) => {
    let userId            = userAuth.userId;
    let userType          = userAuth.userType;

    if (validatedData.salary_type !== "MONTHLY") {
        throw new ResponseError(400, "Salary type must be monthly");
    }
        
    // Menghitung attendance per employee
    const startDate = validatedData.start_date;
    const endDate   = validatedData.end_date;

    const filterPayrollHistory = [];
    if (validatedData.corporate_id && validatedData.corporate_id !== null) {
        filterPayrollHistory.push({
            corporate_id: validatedData.corporate_id
        })
    }
    if (startDate && startDate !== null && endDate && endDate!== null) {
        filterPayrollHistory.push({
            payroll_start_date: {
                gte: new Date(startDate),
                lte: new Date(endDate)
            }
        })
        filterPayrollHistory.push({
            payroll_end_date: {
                gte: new Date(startDate),
                lte: new Date(endDate)
            }
        })
    }

    const checkDataPayrollHistory = await prismaClient.payroll_history.count({
        where: {
            AND: filterPayrollHistory
        }
    })

    if (checkDataPayrollHistory > 0) {
        throw new ResponseError(400, "Payroll history already generated");
    }

    const attendanceFilter = [];
    attendanceFilter.push({
        corporate_id: validatedData.corporate_id
    })
    attendanceFilter.push({
        
    })
    attendanceFilter.push({
        check_in: {
            gte: new Date(startDate),
            lte: new Date(endDate)
        }
    });

    const cleanedAttendanceFilter = attendanceFilter.filter(f => Object.keys(f).length > 0);

    const attendanceEmployeeCount = await prismaClient.attendances.groupBy({
        by: ['employee_id'],
        where: {
            AND: cleanedAttendanceFilter
        },
        _count: {
            employee_id: true
        }
    });


    // Menghitung cuti legal dan ilegal
    const leaveFilter = [];
    leaveFilter.push({
        corporate_id: validatedData.corporate_id
    })
    leaveFilter.push({
        start_date: {
            gte: new Date(startDate),
            lte: new Date(endDate)
        }
    })
    leaveFilter.push({
        status: "APPROVED"
    })

    const leaveRequestData = await prismaClient.leave_requests.findMany({
        where: {
            AND: leaveFilter
        },
        include: {
            leave_types: {
                include : {
                    leave_type_details : {
                        include : {
                            leave_deduction_types : true
                        }
                    }
                }
            },
            users: {
                include: {
                    employees: true
                }
            }
        }
    })
    
    const groupedLeaveTypeDetails = {};  // untuk menyimpan jumlah dari masing masing jenis deduction ||| meal berapa, transport berapa, basic salaray berapa
    leaveRequestData.forEach(leaveRequest => {
        const employeeId          = leaveRequest.users.employee_id;
        const start               = new Date(leaveRequest.start_date);
        const end                 = new Date(leaveRequest.end_date);
        const duration            = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
        const leaveTypes          = leaveRequest.leave_types;
        const leaveTypeDetails    = leaveTypes.leave_type_details;
        leaveTypeDetails.forEach(leaveTypeDetail => {
            const leaveDeductionTypeId = leaveTypeDetail.leave_deduction_type_id;
            const leaveDeductionTypes = leaveTypeDetail.leave_deduction_types;
            const reff_name           = leaveDeductionTypes.reff_name;
            if (!groupedLeaveTypeDetails[employeeId]) {
                groupedLeaveTypeDetails[employeeId] = {};
            }
            if (!groupedLeaveTypeDetails[employeeId][reff_name]) {
                groupedLeaveTypeDetails[employeeId][reff_name] = 0;
            }
            if (!groupedLeaveTypeDetails[employeeId]['leave_legal']) {
                groupedLeaveTypeDetails[employeeId]['leave_legal'] = 0;
            }
            groupedLeaveTypeDetails[employeeId][reff_name] += duration;
            groupedLeaveTypeDetails[employeeId]['leave_legal'] += duration;
        })
    });

    // Payroll Employee
    const totalWorkingDays    = validatedData.total_working_days;
    const payrollFilter =[];
    payrollFilter.push({
        corporate_id: validatedData.corporate_id
    })
    payrollFilter.push({
        salary_type : validatedData.salary_type
    })

    const payrollEmployeeData = await prismaClient.payroll_employees.findMany({
        where: {
            AND: filter
        },
    })

    try {
        const processGeneratePayroll = await prismaClient.$transaction(async (prisma) => {
            const payrollResults = await Promise.all(payrollEmployeeData.map(async (payrollEmployee) => {
                const payroll_employee_id         = payrollEmployee.payroll_employee_id;
                const employee_id                 = payrollEmployee.employee_id;
                const basic_salary                = payrollEmployee.basic_salary;
                const salary_type                 = payrollEmployee.salary_type
                const old_age_security_benefits   = payrollEmployee.old_age_security_benefits
                const meal_allowance_type         = payrollEmployee.meal_allowance_type
                const meal_allowance              = payrollEmployee.meal_allowance
                const transportation_allowance    = payrollEmployee.transportation_allowance
                const fixed_allowance             = payrollEmployee.fixed_allowance
                const position_allowance          = payrollEmployee.position_allowance
                const attendance_incentive        = payrollEmployee.attendance_incentive
                const overtime_pay                = payrollEmployee.overtime_pay
                const overtime_status             = payrollEmployee.overtime_status
                const corporate_id                = payrollEmployee.corporate_id
    
                const filterAttendanceEmployeeCount   = attendanceEmployeeCount.find(item => item.employee_id === employee_id);
                const filterLeaveRequestCount         = groupedLeaveTypeDetails[employee_id];

                let workingDaysActiveAttendance = 0;

                if (filterAttendanceEmployeeCount && filterAttendanceEmployeeCount._count && filterAttendanceEmployeeCount._count.employee_id > 0) {
                    workingDaysActiveAttendance = filterAttendanceEmployeeCount._count.employee_id;
                }

                let basicSalaryCountDeduction = 0;
                let mealCountDeduction        = 0;
                let transportCountDeduction   = 0;
                let leaveLegalCount           = 0;

                if (filterLeaveRequestCount && filterLeaveRequestCount.basic_salary) {
                    basicSalaryCountDeduction = filterLeaveRequestCount.basic_salary;
                }
                if (filterLeaveRequestCount && filterLeaveRequestCount.meal) {
                    mealCountDeduction = filterLeaveRequestCount.meal;
                }
                if (filterLeaveRequestCount && filterLeaveRequestCount.transport) {
                    transportCountDeduction = filterLeaveRequestCount.transport;
                }
                if (filterLeaveRequestCount && filterLeaveRequestCount.leave_legal) {
                    leaveLegalCount = filterLeaveRequestCount.leave_legal;
                }
    
                const workingDaysActive = workingDaysActiveAttendance + leaveLegalCount
                let totalLeaveCount = leaveLegalCount;
                let workingDaysActiveABSEN = 0;
                if (workingDaysActive !== totalWorkingDays) {
                    // ada ilegal cuti
                    workingDaysActiveABSEN = totalWorkingDays - workingDaysActive;
                    basicSalaryCountDeduction += workingDaysActiveABSEN;
                    mealCountDeduction += workingDaysActiveABSEN;
                    transportCountDeduction += workingDaysActiveABSEN;
                    totalLeaveCount += workingDaysActiveABSEN;
                }
    
                const basicSalaryDay          = basic_salary / totalWorkingDays; // Gaji pokok perhari
                const mealAllowanceDay        = meal_allowance / totalWorkingDays; // Makanan Perhari
                const transportAllowanceDay   = transportation_allowance / totalWorkingDays; // Transport perhari
    
                const basicSalaryDeduction = Math.round(basicSalaryDay * basicSalaryCountDeduction);
                const mealDeduction        = Math.round(mealAllowanceDay * mealCountDeduction);
                const transportDeduction   = Math.round(transportAllowanceDay * transportCountDeduction);
                const deductionTotal       = basicSalaryDeduction + mealDeduction + transportDeduction;
    
                const basicSalary           = basic_salary - basicSalaryDeduction;
                const mealAllowance         = meal_allowance - mealDeduction;
                const transportAllowance    = transportation_allowance - transportDeduction;

                const totalSalary           = basic_salary + meal_allowance + transportation_allowance + position_allowance + fixed_allowance + attendance_incentive;
    
                let grandTotal            = basicSalary + mealAllowance + transportAllowance + position_allowance + fixed_allowance + attendance_incentive;
                grandTotal = Math.ceil(grandTotal / 100) * 100;

                const totalBonus    = attendance_incentive

                const insertData = {
                    payroll_history_id: getId(),
                    payroll_employee_id,
                    payroll_start_date: formatISO(startDate),
                    payroll_end_date: formatISO(endDate),
                    employee_id,
                    basic_salary,
                    position_allowance,
                    transportation_allowance,
                    fixed_allowance,
                    meal_allowance,
                    overtime_pay,
                    attendance_incentive,
                    monthly_bonus : 0,
                    reward_bonus : 0,
                    basic_salary_deduction : basicSalaryDeduction,
                    meal_deduction : mealDeduction,
                    transportation_deduction : transportDeduction,
                    loan_deduction : 0,
                    cooperative_deduction : 0,
                    other_deduction : 0,
                    total_basic_salary : basicSalary,
                    total_overtime_salary : 0,
                    total_bonus : totalBonus,
                    total_deduction : deductionTotal,
                    grand_total : grandTotal,
                    payroll_date: formatISO(startDate),
                    overall_status : "PENDING",
                    process_status : "UNPAID",
                    total_paid : 0,
                    total_salary: totalSalary,
                    total_unpaid : grandTotal,
                    leave_total : totalLeaveCount,
                    workig_days : workingDaysActiveAttendance,
                    total_working_days: totalWorkingDays,
                    workig_days : totalWorkingDays,
                    leave_ilegal_days : workingDaysActiveABSEN,
                    leave_legal_days : leaveLegalCount,
                    overtime_hours : 0,
                    salary_type,
                    corporate_id,
                    created_by: userId,
                    updated_by: userId
                }
    
                const insertPayrollHistory = await prisma.payroll_history.create({
                    data : insertData
                })

                if (!insertPayrollHistory) throw new ResponseError(500, "Failed to create data");
                return insertPayrollHistory;
            }));
            if (!payrollResults) {
                throw new Error("Failed to create Data");
            }
            return payrollResults;
        });

        if  (processGeneratePayroll) {
            const requestId = getId();
            return ResponseSuccessDetail(processGeneratePayroll, requestId);
        } else {
            throw new ResponseError(500, "Failed to create Data");
        }
    } catch (error) {
        const requestId = getId();
        const createErrorLog = await createLog(
            requestId,
            validatedData,
            "ERROR",
            userId,
            "generatePayrollEmployee",
            error.message
        )
        return createErrorLog;
    }
}

const detailPayrollHistory = async (userAuth, request) => {
    const userId    = userAuth.userId;
    const userType  = userAuth.userType;
    const validatedData = validate(detailPayrollHistoryValidation, request);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);
        if (!userData.success) throw new ResponseError(504, userData.message);
        validatedData.corporate_id = userData.data.corporate_id;
    } else {
        if (!validatedData.corporate_id) throw new ResponseError(400, "Corporate id is required");
        if (validatedData.corporate_id === null) throw new ResponseError(400, "Corporate id is required");
    }
    const filter = [];
    if (validatedData.corporate_id && validatedData.corporate_id!== null) {
        filter.push({
            corporate_id: validatedData.corporate_id
        })
    }
    if (validatedData.payroll_history_id && validatedData.payroll_history_id!== null) {
        filter.push({
            payroll_history_id: validatedData.payroll_history_id
        })
    }

    const checkPayrollHistory = await prismaClient.payroll_history.count({
        where: {
            AND: filter
        }
    })
    if (checkPayrollHistory === 0) throw new ResponseError(404, "Payroll history not found");

    const payrollHistoryDetail = await prismaClient.payroll_history.findUnique({
        where: {
            payroll_history_id: validatedData.payroll_history_id
        },
        select: {
            payroll_history_id: true,
            payroll_employee_id: true,
            payroll_start_date: true,
            payroll_end_date: true,
            employee_id: true,
            basic_salary: true,
            position_allowance: true,
            transportation_allowance: true,
            fixed_allowance: true,
            meal_allowance: true,
            overtime_pay: true,
            attendance_incentive: true,
            monthly_bonus: true,
            reward_bonus: true,
            basic_salary_deduction: true,
            meal_deduction: true,
            transportation_deduction: true,
            loan_deduction: true,
            cooperative_deduction: true,
            other_deduction: true,
            total_basic_salary: true,
            total_overtime_salary: true,
            total_bonus: true,
            total_deduction: true,
            grand_total: true,
            payroll_date: true,
            overall_status: true,
            process_status: true,
            total_paid: true,
            total_unpaid: true,
            total_salary: true,
            leave_total: true,
            workig_days: true,
            total_working_days: true,
            overtime_hours: true,
            print_slip: true,
            salary_type: true,
            leave_ilegal_days: true,
            leave_legal_days: true,
            payroll_payments: {
                select: {
                    payroll_payment_id: true,
                    user_id: true,
                    employee_id: true,
                    payment_date: true,
                    amount: true,
                    payment_code: true,
                    payment_type: true,
                    status: true,
                    note: true,
                }
            },
            employees: {
                select : {
                    full_name: true,
                    nick_name: true,
                    departments : {
                        select: {
                            name: true,
                            code: true,
                        }
                    }
                }
            }
        }
    })
    return ResponseSuccessDetail(payrollHistoryDetail);

}

const registerPayrollPayment = async (userAuth, request) => {
    let userId    = userAuth.userId;
    let userType  = userAuth.userType;
    const validatedData = validate(registerPayrollPaymentValidation, request);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);
        if (!userData.success) throw new ResponseError(504, userData.message);
        validatedData.corporate_id = userData.data.corporate_id;
    } else {
        if (!validatedData.corporate_id) throw new ResponseError(400, "Corporate id is required");
        if (validatedData.corporate_id === null) throw new ResponseError(400, "Corporate id is required");
    }

    const filter = [];
    if (validatedData.corporate_id && validatedData.corporate_id !== null) {
        filter.push({
            corporate_id: validatedData.corporate_id
        })
    }
    if (validatedData.payroll_history_id && validatedData.payroll_history_id !== null) {
        filter.push({
            payroll_history_id: validatedData.payroll_history_id
        })
    }
    const checkPayrollHistory = await prismaClient.payroll_history.count({
        where: {
            AND: filter
        }
    })

    if (checkPayrollHistory === 0) throw new ResponseError(404, "Payroll history not found");


    const payrollHistoryDetail = await prismaClient.payroll_history.findUnique({
        where: {
            payroll_history_id: validatedData.payroll_history_id
        },
        include: {
            employees: {
                include: {
                    users: true
                }
            }
        }
    })

    const totalPaidHistory = payrollHistoryDetail.total_paid;
    const totalUnpaidHistory = payrollHistoryDetail.total_unpaid;
    if (totalUnpaidHistory <= 0) throw new ResponseError(400, "Payroll history already paid");

    const totalPaid = totalPaidHistory + validatedData.amount;
    const totalUnpaid = totalUnpaidHistory - validatedData.amount;
    const overallStatus = totalUnpaid === 0 ? "DONE" : "PROCESS";
    const processStatus = totalUnpaid === 0 ? "PAID" : "PARTIAL";

    if (totalUnpaid < 0) throw new ResponseError(400, "Payroll history already paid");

    const dataUpdatePayrollHistory = {
        total_paid: totalPaid,
        total_unpaid: totalUnpaid,
        overall_status: overallStatus,
        process_status: processStatus,
        updated_by: userId
    }
 
    const countPayrollPayment = await prismaClient.payroll_payments.count({
        where: {
            payroll_history_id: validatedData.payroll_history_id
        }
    })

    const createData = {
        payroll_payment_id    : getId(),
        payroll_history_id    : validatedData.payroll_history_id,
        user_id               : payrollHistoryDetail.employees.users[0].user_id,
        employee_id           : payrollHistoryDetail.employee_id,
        payment_date          : validatedData.payment_date,
        amount                : validatedData.amount,
        // payment_code          : `PAYP-${generateUniqueCodeYMDT()}`,
        payment_code          : validatedData.payment_code,
        payment_type          : String(countPayrollPayment + 1), // 1 = 1st payment, 2 = 2nd payment, 3 = 3rd payment, etc
        created_by            : userId,
        updated_by            : userId
    }

    if (validatedData.status && validatedData.status !== null) {
        createData.status = validatedData.status;
    }
    if (validatedData.note && validatedData.note !== null) {
        createData.note = validatedData.note;
    }

    try {
        const prosessCreatePayrollPayment = await prismaClient.$transaction(async (prisma) => {
            const insertPayrollPayment = await prisma.payroll_payments.create({
                data: createData
            })
            if (!insertPayrollPayment) throw new ResponseError(500, "Failed to create data payroll payment");
            const updatePayrollHistory = await prisma.payroll_history.update({
                where : {
                    payroll_history_id: validatedData.payroll_history_id
                },
                data: dataUpdatePayrollHistory
            })
            if (!updatePayrollHistory) throw new ResponseError(500, "Failed to update data payroll history");
            updatePayrollHistory.payroll_payments = insertPayrollPayment;
            return updatePayrollHistory;
        })
        if (!prosessCreatePayrollPayment) throw new ResponseError(500, "Failed to prosess");
        const requestId = getId();
        return ResponseSuccessDetail(prosessCreatePayrollPayment, requestId);
    } catch (error) {
        const requestId = getId();
        const createErrorLog = await createLog(
            requestId,
            validatedData,
            "ERROR",
            userId,
            "registerPayrollPayment",
            error.message
        )
        return createErrorLog;
    }
}

export default {
    registerPayrollEmployee,
    updatePayrollEmployee,
    listPayrollEmployee,
    generatePayrollEmployee,
    listPayrollHistory,
    updatePayrollHistory,
    detailPayrollEmployee,
    detailPayrollHistory,
    registerPayrollPayment
}