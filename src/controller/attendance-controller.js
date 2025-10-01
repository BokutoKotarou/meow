import attendanceService from "../service/attendance-service.js";

const getLiveAttendance = async (req, res, next) => {
    try {
        const result = await attendanceService.getLiveAttendance(req.authUser, req.query);
        res.status(200).json(result);
    } catch (e) {
        next(e);
    }
};

const listAttendance = async (req, res, next) => {
    try {
        const result = await attendanceService.listAttendance(req.authUser, req.query);
        res.status(200).json(result);
    } catch (e) {
        next(e);
    }
};

const listAttendanceByCorporates = async (req, res, next) => {
    try {
        const result = await attendanceService.listAttendanceByCorporates(req.authUser, req.query);
        res.status(200).json(result);
    } catch (e) {
        next(e);
    }
};

export default {
    getLiveAttendance, listAttendance, listAttendanceByCorporates
};