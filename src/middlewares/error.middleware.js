const { captureError } = require("../utils/errorLog");

module.exports = (err, req, res, next) => {
  const status = err.status || 500;
  captureError(err);

  res.status(status).json({
    error: err.message || 'Internal server error',
  });
};
