import deviceService from "../service/device-service.js";

const registerDevice = async (req, res, next) => {
    try {
        const result = await deviceService.registerDevice(req.authUser, req.body);
        res.status(200).json(result);
    } catch (e) {
        next(e);
    }
};

const listDevice = async (req, res, next) => {
    try {
        const result = await deviceService.listDevice(req.authUser, req.query);
        res.status(200).json(result);
    } catch (e) {
        next(e);
    }
};

export default {
    registerDevice, listDevice
};