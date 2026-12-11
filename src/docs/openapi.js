const { version } = require("../../package.json");

const errorResponse = {
  description: "Error",
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/Error" },
    },
  },
};

const idParam = (name = "id") => ({
  name,
  in: "path",
  required: true,
  schema: { type: "integer" },
});

module.exports = {
  openapi: "3.0.3",
  info: {
    title: "Fuel Conversion API",
    version: version || "1.0.0",
    description: [
      "API for companies, users and converting fleet fuel files to CSV.",
      "",
      "📖 **[API usage guide](/api-guide)**: sign-in flow, error codes, file formats and examples.",
      "",
      "To try protected endpoints: call `POST /auth/login`, copy `access_token`, then click **Authorize**.",
    ].join("\n"),
  },
  externalDocs: {
    description: "API usage guide",
    url: "/api-guide",
  },
  servers: [{ url: "/api/v1" }],
  // Every route needs the token from POST /auth/login unless it says otherwise
  security: [{ bearerAuth: [] }],
  tags: [
    { name: "Health" },
    { name: "Setup" },
    { name: "Auth" },
    { name: "Companies" },
    { name: "Users" },
    { name: "Converter" },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
    schemas: {
      Error: {
        type: "object",
        properties: {
          success: { type: "boolean", example: false },
          message: { type: "string" },
        },
      },
      Company: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          company_code: { type: "string", example: "CMP-20261211-M01" },
          name: { type: "string", example: "Mobile Innovation" },
          created_at: { type: "string", format: "date-time" },
          updated_at: { type: "string", format: "date-time" },
        },
      },
      User: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          company_code: { type: "string", example: "CMP-20261211-M01" },
          username: { type: "string", example: "admin" },
          created_at: { type: "string", format: "date-time" },
          updated_at: { type: "string", format: "date-time" },
        },
      },
    },
  },
  paths: {
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Sign in — returns access_token for the Authorization: Bearer header",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["username", "password"],
                properties: {
                  username: { type: "string", example: "admin" },
                  password: { type: "string", example: "secret123" },
                  remember: { type: "boolean", description: "true = 30-day token, otherwise 12 hours" },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: "Result of the password check",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean" },
                    data: {
                      type: "object",
                      properties: {
                        isMatch: { type: "boolean" },
                        user: { $ref: "#/components/schemas/User" },
                        access_token: { type: "string" },
                        expires_in: { type: "string", example: "12h" },
                      },
                    },
                  },
                },
              },
            },
          },
          400: errorResponse,
          401: errorResponse,
          500: errorResponse,
        },
      },
    },

    "/health": {
      get: {
        tags: ["Health"],
        summary: "Health check — API version, uptime and database status (also at GET /api/v1)",
        security: [],
        responses: {
          200: {
            description: "API and database are up",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean", example: true },
                    message: { type: "string", example: "Fuel Conversion API v1" },
                    status: { type: "string", enum: ["OK", "DEGRADED"], example: "OK" },
                    version: { type: "string", example: "1.0.4" },
                    commit: { type: "string", example: "a69cee8" },
                    startedAt: { type: "string", format: "date-time" },
                    uptimeSeconds: { type: "integer", example: 3600 },
                    database: {
                      type: "object",
                      properties: {
                        status: { type: "string", enum: ["up", "down"] },
                        latencyMs: { type: "integer", example: 2 },
                        error: { type: "string", example: "ECONNREFUSED" },
                      },
                    },
                    timestamp: { type: "string", format: "date-time" },
                  },
                },
              },
            },
          },
          503: { description: "Database unreachable (status DEGRADED, database.status down)" },
        },
      },
    },

    "/setup/status": {
      get: {
        tags: ["Setup"],
        summary: "First run? needsSetup is true while there are no users",
        security: [],
        responses: { 200: { description: "{ success, data: { needsSetup } }" }, 500: errorResponse },
      },
    },
    "/setup": {
      post: {
        tags: ["Setup"],
        summary: "Create the first company and the SUPER_ADMIN account (only while there are no users)",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["company_name", "password"],
                properties: {
                  company_name: { type: "string", example: "Mobile Innovation" },
                  password: { type: "string", minLength: 8 },
                },
              },
            },
          },
        },
        responses: {
          201: { description: "Created; same response as /auth/login (signed in as SUPER_ADMIN)" },
          400: errorResponse,
          409: errorResponse,
          500: errorResponse,
        },
      },
    },
    "/auth/change-username": {
      post: {
        tags: ["Auth"],
        summary: "Change your own username (returns a new access_token; not for SUPER_ADMIN)",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["username", "currentPassword"],
                properties: {
                  username: { type: "string", pattern: "^[a-zA-Z0-9_]{3,30}$" },
                  currentPassword: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          200: { description: "Renamed; use the new access_token from now on" },
          400: errorResponse,
          401: errorResponse,
          409: errorResponse,
          500: errorResponse,
        },
      },
    },
    "/auth/change-password": {
      post: {
        tags: ["Auth"],
        summary: "Change your own password (signed-in user)",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["currentPassword", "newPassword"],
                properties: {
                  currentPassword: { type: "string" },
                  newPassword: { type: "string", minLength: 6 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: "Password changed" },
          400: errorResponse,
          401: errorResponse,
          404: errorResponse,
          500: errorResponse,
        },
      },
    },

    "/companies": {
      get: {
        tags: ["Companies"],
        summary: "List companies",
        responses: {
          200: {
            description: "All companies",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/Company" },
                },
              },
            },
          },
          500: errorResponse,
        },
      },
      post: {
        tags: ["Companies"],
        summary: "Create a company (company_code is generated)",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name"],
                properties: {
                  name: { type: "string", example: "Mobile Innovation" },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: "Created",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Company" },
              },
            },
          },
          500: errorResponse,
        },
      },
    },
    "/companies/{id}": {
      parameters: [idParam()],
      get: {
        tags: ["Companies"],
        summary: "Get company by ID",
        responses: {
          200: {
            description: "Company",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Company" },
              },
            },
          },
          404: errorResponse,
          500: errorResponse,
        },
      },
      put: {
        tags: ["Companies"],
        summary: "Rename a company",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name"],
                properties: { name: { type: "string" } },
              },
            },
          },
        },
        responses: {
          200: {
            description: "Updated company",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Company" },
              },
            },
          },
          400: errorResponse,
          404: errorResponse,
          409: errorResponse,
          422: errorResponse,
          500: errorResponse,
        },
      },
      delete: {
        tags: ["Companies"],
        summary: "Delete a company (also deletes its users; not allowed for the SUPER_ADMIN company)",
        responses: {
          204: { description: "Deleted" },
          400: errorResponse,
          404: errorResponse,
          500: errorResponse,
        },
      },
    },
    "/companies/code/{companyCode}": {
      get: {
        tags: ["Companies"],
        summary: "Get company by code",
        parameters: [
          {
            name: "companyCode",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: {
            description: "Company",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Company" },
              },
            },
          },
          404: errorResponse,
          500: errorResponse,
        },
      },
    },

    "/users": {
      get: {
        tags: ["Users"],
        summary: "List users",
        responses: {
          200: {
            description: "All users",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean" },
                    data: {
                      type: "object",
                      properties: {
                        count: { type: "integer" },
                        users: {
                          type: "array",
                          items: { $ref: "#/components/schemas/User" },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          500: errorResponse,
        },
      },
      post: {
        tags: ["Users"],
        summary: "Create a user",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["username", "password", "company_code"],
                properties: {
                  username: {
                    type: "string",
                    pattern: "^[a-zA-Z0-9_]{3,30}$",
                    example: "john_doe",
                  },
                  password: {
                    type: "string",
                    minLength: 6,
                    example: "secret123",
                  },
                  company_code: {
                    type: "string",
                    example: "CMP-20261211-M01",
                  },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: "Created",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean" },
                    message: { type: "string" },
                    data: { type: "object" },
                  },
                },
              },
            },
          },
          400: errorResponse,
          409: errorResponse,
          500: errorResponse,
        },
      },
    },
    "/users/{id}": {
      parameters: [idParam()],
      get: {
        tags: ["Users"],
        summary: "Get user by ID",
        responses: {
          200: {
            description: "User",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean" },
                    data: { $ref: "#/components/schemas/User" },
                  },
                },
              },
            },
          },
          404: errorResponse,
          500: errorResponse,
        },
      },
      delete: {
        tags: ["Users"],
        summary: "Delete a user (the SUPER_ADMIN account cannot be deleted)",
        responses: {
          200: { description: "Deleted" },
          400: errorResponse,
          403: errorResponse,
          404: errorResponse,
          500: errorResponse,
        },
      },
    },
    "/users/{id}/password": {
      parameters: [idParam()],
      put: {
        tags: ["Users"],
        summary: "Reset a user password (confirmed with the SUPER_ADMIN password)",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["new_password", "admin_password"],
                properties: {
                  new_password: { type: "string", minLength: 6, example: "newSecret123" },
                  admin_password: { type: "string", description: "Current password of the SUPER_ADMIN account" },
                },
              },
            },
          },
        },
        responses: {
          200: { description: "Password reset" },
          400: errorResponse,
          404: errorResponse,
          500: errorResponse,
        },
      },
    },

    "/users/{id}/username": {
      parameters: [idParam()],
      put: {
        tags: ["Users"],
        summary: "Rename a user (SUPER_ADMIN; the SUPER_ADMIN account cannot be renamed)",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["username"],
                properties: {
                  username: { type: "string", pattern: "^[a-zA-Z0-9_]{3,30}$" },
                },
              },
            },
          },
        },
        responses: {
          200: { description: "Renamed" },
          400: errorResponse,
          404: errorResponse,
          409: errorResponse,
          500: errorResponse,
        },
      },
    },

    "/converter": {
      post: {
        tags: ["Converter"],
        summary: "Convert master + fleet Excel files to CSV",
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                required: ["master", "fleet"],
                properties: {
                  master: { type: "string", format: "binary" },
                  fleet: { type: "string", format: "binary" },
                  vehicleField: {
                    type: "string",
                    enum: ["vehicleNumber", "vehicleCode"],
                    default: "vehicleNumber",
                  },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: "CSV file download",
            content: {
              "text/csv": { schema: { type: "string", format: "binary" } },
            },
          },
          500: errorResponse,
        },
      },
    },
  },
};
