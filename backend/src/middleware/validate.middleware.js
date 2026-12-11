const { ApiError } = require("../utils/ApiError");

const validate = (schema) => (req, res, next) => {
  const validated = {};

  if (schema.params) {
    const resParams = schema.params.safeParse(req.params);
    if (!resParams.success) {
      return next(
        new ApiError(400, "Invalid route parameters", resParams.error.flatten().fieldErrors)
      );
    }
    validated.params = resParams.data;
    Object.assign(req.params, resParams.data);
  }

  if (schema.query) {
    const resQuery = schema.query.safeParse(req.query);
    if (!resQuery.success) {
      return next(
        new ApiError(400, "Invalid query parameters", resQuery.error.flatten().fieldErrors)
      );
    }
    validated.query = resQuery.data;
  }

  if (schema.body) {
    const resBody = schema.body.safeParse(req.body);
    if (!resBody.success) {
      return next(
        new ApiError(400, "Validation failed", resBody.error.flatten().fieldErrors)
      );
    }
    validated.body = resBody.data;
    req.body = resBody.data;
  }

  req.validated = validated;
  next();
};

module.exports = { validate };
