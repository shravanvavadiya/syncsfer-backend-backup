const swaggerAutogen = require("swagger-autogen")({ openapi: "3.0.0" });

const doc = {
  info: {
    version: "1.0.0",
    title: "Syncsfer App",
  },
  host: "http://localhost:8877",
  schemes: ["http", "https"],
  security: [{ bearerAuth: [] }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        in: "header",
        name: "Authorization",
        description: "Bearer token to access these api endpoints",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
    schemas: {
      signUp: {
        name: "string",
        email: "string",
        password: "string",
        confirmPassword: "string",
      },
      login: {
        email: "string",
        password: "string",
      },
      googleLoginSchema: {
        token: "string"
      },
      verifyOtp: {
        email: "string",
        otp: "string",
      },
      forgotPassword: {
        email: "string",
        password: "string",
        confirmPassword: "string",
      },
      socialVerify: {
        token: "string",
      },
      updateFcmToken: {
        fcmToken: "string",
      },
      subCategoryCreate: {
        name: "string",
        categoryId: "string",
      },
      timeSlotsCreate: {
        timeSlots: [{}],
      },
      createReview: {
        task: "string",
        rating: "string",
        caption: "string",
      },
      createTask: {
        title: "string",
        description: "string",
        type: "string",
        credit_hours: "string",
        location: "string",
        receiver: "string",
        taskType: "string",
        schedule_time: [{}],
        skills: [],
      },
      purchaseCredits: {
        paymentMethod: "string",
        billingDetails: {
          name: "string",
          email: "string",
          address: "string",
          city: "string",
          state: "string",
          zipCode: "string",
          country: "string"
        }
      },
      purchaseCreditPackage: {
        packageId: "number",
        paymentMethod: "string",
        billingDetails: {
          name: "string",
          email: "string",
          address: "string",
          city: "string",
          state: "string",
          zipCode: "string",
          country: "string"
        }
      }
    },
  },
};

const outputFile = "./swagger-output.json";
const routes = ["./app.js", "./routes/creditRoutes.js"];

swaggerAutogen(outputFile, routes, doc);

//--- swagger run :- npm run swagger
