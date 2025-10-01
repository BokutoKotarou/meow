import permissionLogService from "../service/permission-log-service.js";

const listLogPermission = async (req, res, next) => {
  try {
    const result = await permissionLogService.listLogPermission(
      req.authUser,
      req.query
    );
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

export default {
  listLogPermission,
};
