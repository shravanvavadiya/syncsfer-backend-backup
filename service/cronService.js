const cron = require("node-cron");
const {
  timeslot_expire_date_delete,
} = require("../controllers/userControllers");

cron.schedule("0 0 * * *", async () => {
  console.log("Running Cron Job: Delete Expired Timeslots");
  await timeslot_expire_date_delete();
});


module.exports = cron