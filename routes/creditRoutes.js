const express = require("express");
const router = express.Router();
const creditController = require("../controllers/creditController");
const authMiddleware = require("../middleware/authMiddleware");
router.post("/webhook", creditController.handleWebhook);
// Apply authentication middleware to all credit routes
router.use(authMiddleware);


router.get("/balance", creditController.getUserCredits);



router.get("/history", creditController.getCreditHistory);


router.get("/payments", creditController.getPaymentHistory);




router.post("/checkout", creditController.createCheckoutSession);





module.exports = router; 