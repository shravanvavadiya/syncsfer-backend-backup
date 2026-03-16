const mongoose = require("mongoose");

const dbConnection = () => {
  mongoose
    .connect(process.env.MONGO_URL, {
      // useNewUrlParser: true,
      // useUnifiedTopology: true
    })
    .then(() => {
      console.log("=== Database connect successfully ===");
    })
    .catch((err) => {
      console.log("Database connection Error ==>", err);
    });
};

module.exports = dbConnection
