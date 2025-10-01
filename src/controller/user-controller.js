import userService from "../service/user-service.js";

const registerUser = async (req, res, next) => {
  try {
    const result = await userService.registerUser(req.authUser, req.body);
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const loginUser = async (req, res, next) => {
  try {
    const result = await userService.loginUser(req.body);
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const registerUserCorporate = async (req, res, next) => {
  try {
    const result = await userService.registerUserCorporate(req.body);
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const registerUserPlatform = async (req, res, next) => {
  try {
    const result = await userService.registerUserPlatform(req.body);
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const listUser = async (req, res, next) => {
  try {
    const result = await userService.listUser(req.authUser, req.query);
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const detailUser = async (req, res, next) => {
  try {
    const request = {};
    request.user_id = req.params.user_id;

    const result = await userService.detailUser(req.authUser, request);
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const updateUser = async (req, res, next) => {
  try {
    const request = req.body;
    request.user_id = req.params.user_id;
    const result = await userService.updateUser(req.authUser, request);
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const updateEmployee = async (req, res, next) => {
  try {
    const request = req.body;
    request.user_id = req.params.user_id;
    const result = await userService.updateEmployee(req.authUser, request);
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const registerUserClientToDevices = async (req, res, next) => {
  try {
    const result = await userService.registerUserClientToDevices(
      req.authUser,
      req.body
    );
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const getUserDataFromDevices = async (req, res, next) => {
  try {
    const request = {};
    request.corporate_id = req.params.corporate_id;

    const result = await userService.getUserDataFromDevices(
      req.authUser,
      request
    );
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

export default {
  registerUser,
  loginUser,
  registerUserCorporate,
  registerUserPlatform,
  listUser,
  detailUser,
  registerUserClientToDevices,
  getUserDataFromDevices,
  updateUser,
  updateEmployee,
};
