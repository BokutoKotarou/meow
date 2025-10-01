export const sanitizeRequestBody = (req, res, next) => {
  Object.keys(req.body).forEach((key) => {
    if (typeof req.body[key] === "string") {
      req.body[key] = req.body[key].trim();
    }
    if (req.body[key] === "") {
      req.body[key] = null;
    } else if (!isNaN(req.body[key]) && req.body[key] !== null) {
      req.body[key] = parseFloat(req.body[key]);
    }
  });
  next();
};

export const sanitizeQueryParams = (req, res, next) => {
  Object.keys(req.query).forEach((key) => {
    if (typeof req.query[key] === "string") {
      req.query[key] = req.query[key].trim();
    }
    if (req.query[key] === "") {
      req.query[key] = null;
    } else if (!isNaN(req.query[key])) {
      req.query[key] = parseFloat(req.query[key]);
    }
  });
  next();
};
