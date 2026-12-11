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
    description:
      "API for companies, users and converting fleet fuel files to CSV.",
  },
  servers: [{ url: "/api/v1" }],
  tags: [
    { name: "Auth" },
    { name: "Companies" },
    { name: "Users" },
    { name: "Converter" },
  ],
  components: {
    securitySchemes: {
      basicAuth: { type: "http", scheme: "basic" },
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
          role: { type: "string", example: "user" },
          is_active: { type: "integer", example: 1 },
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
        summary: "Verify username and password",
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
                      },
                    },
                  },
                },
              },
            },
          },
          400: errorResponse,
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
          500: errorResponse,
        },
      },
      delete: {
        tags: ["Companies"],
        summary: "Delete a company (also deletes its users)",
        responses: {
          204: { description: "Deleted" },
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
        summary: "Delete a user (requires Basic Auth; superadmin cannot be deleted)",
        security: [{ basicAuth: [] }],
        responses: {
          200: { description: "Deleted" },
          400: errorResponse,
          403: errorResponse,
          404: errorResponse,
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
