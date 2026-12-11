const express = require("express");
const cors = require("cors");

const { version } = require("../package.json");
const errorLog = require("./utils/errorLog");

errorLog.install(); // capture console.error / unhandled errors into logs/

const app = express();

app.use(errorLog.requestContext);
app.use(cors());
app.use(express.json());

// Root
app.get("/", (req, res) => res.redirect(`/api/v1`));

app.get("/api/v1", (req, res) => {
  res.json({
    success: true,
    message: "Fuel Conversion API v1",
    version: version || "1.0.0",
    status: "OK",
    timestamp: new Date().toISOString(),
  });
});

// Swagger UI
const swaggerUi = require("swagger-ui-express");
const openapiSpec = require("./docs/openapi");
app.get("/api-docs.json", (req, res) => res.json(openapiSpec));
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(openapiSpec));

// API usage guide (apiguide.md rendered as a page)
app.use("/api-guide", require("./routes/apiGuide.routes"));

// Register routes
const routes = require("./routes");
app.use(`/api/v1`, routes);

const errorHandler = require("./middlewares/error.middleware");
app.use(errorHandler);

module.exports = app;
