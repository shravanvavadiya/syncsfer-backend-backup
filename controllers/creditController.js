const creditModel = require("../models/creditModel");
const creditHistoryModel = require("../models/creditHistoryModel");
const paymentModel = require("../models/paymentModel");
const userModel = require("../models/userModel");
const mongoose = require("mongoose");
const Stripe = require("stripe");
const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

// Simulate payment gateway processing
async function processPayment(payment) {
  // Simulate payment processing delay
  await new Promise((resolve) => setTimeout(resolve, 1000));

  // Simulate 95% success rate
  const isSuccess = Math.random() > 0.05;

  if (isSuccess) {
    return {
      success: true,
      transactionId: `TXN_${Date.now()}_${Math.random()
        .toString(36)
        .substr(2, 9)}`,
      response: {
        status: "success",
        message: "Payment processed successfully",
      },
    };
  } else {
    return {
      success: false,
      error: "Payment gateway error",
      errorCode: "PAYMENT_FAILED",
    };
  }
}

// Initialize credits for a user (called when user registers)
async function initializeUserCredits(userId) {
  try {
    const existingCredits = await creditModel.findOne({ userId });
    if (!existingCredits) {
      const newCredits = new creditModel({
        userId,
        purchasedCredits: 0,
        earnedCredits: 0,
        spentCredits: 0,
        availableCredits: 0,
        totalCredits: 0,
        maxCreditsAllowed: 5, // Default limit of 5 credits
      });
      await newCredits.save();
      return newCredits;
    }
    return existingCredits;
  } catch (error) {
    throw new Error(`Error initializing user credits: ${error.message}`);
  }
}

// Credit Controller
class CreditController {
  // Get user's credit balance
  async getUserCredits(req, res) {
    try {
      // #swagger.tags = ['Credits']
      // #swagger.description = 'Get user credit balance including purchased, earned, spent, available, and total credits'

      const userId = req.user.id;

      let userCredits = await creditModel.findOne({ userId });

      if (!userCredits) {
        userCredits = await initializeUserCredits(userId);
      }

      res.status(200).json({
        success: true,
        message: "User credits retrieved successfully",
        data: {
          purchasedCredits: userCredits.purchasedCredits,
          earnedCredits: userCredits.earnedCredits,
          spentCredits: userCredits.spentCredits,
          availableCredits: userCredits.availableCredits,
          totalCredits: userCredits.totalCredits,
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Error retrieving user credits",
        error: error.message,
      });
    }
  }

  // Purchase credits with payment gateway integration
  //   async purchaseCredits(req, res) {
  //     try {
  //       // #swagger.tags = ['Credits']
  //       // #swagger.description = 'Purchase basic credit package (5 credits for $100)'
  //       /*  #swagger.requestBody = {
  //             required: true,
  //             content: {
  //                 "application/json": {
  //                     schema: {
  //                         $ref: "#/components/schemas/purchaseCredits"
  //                     }
  //                 }
  //             }
  //         }
  //       */

  //       const userId = req.user.id;
  //       const { paymentMethod, billingDetails } = req.body;

  //       // Fixed pricing: $100 = 5 credit hours
  //       const amount = 100;
  //       const creditsToPurchase = 5;

  //       // Check current user credits
  //       let userCredits = await creditModel.findOne({ userId });
  //       if (!userCredits) {
  //         userCredits = await initializeUserCredits(userId);
  //       }

  //       // Check if user already has maximum credits
  //       if (userCredits.purchasedCredits >= userCredits.maxCreditsAllowed) {
  //         return res.status(400).json({
  //           success: false,
  //           message: "Maximum credit limit reached",
  //           error: `You can only purchase up to ${userCredits.maxCreditsAllowed} credits. You already have ${userCredits.purchasedCredits} credits.`,
  //           currentCredits: userCredits.purchasedCredits,
  //           maxAllowed: userCredits.maxCreditsAllowed
  //         });
  //       }

  //       // Calculate how many credits user can still purchase
  //       const remainingCredits = userCredits.maxCreditsAllowed - userCredits.purchasedCredits;
  //       const actualCreditsToPurchase = Math.min(creditsToPurchase, remainingCredits);

  //       // If user can't purchase the full 5 credits, adjust the amount
  //       const adjustedAmount = (actualCreditsToPurchase / creditsToPurchase) * amount;

  //       // Generate unique payment ID
  //       const paymentId = `PAY_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  //       // Create payment record
  //       const payment = new paymentModel({
  //         userId,
  //         paymentId,
  //         amount: adjustedAmount,
  //         currency: "USD",
  //         creditsPurchased: actualCreditsToPurchase,
  //         paymentMethod,
  //         billingDetails,
  //         status: "PENDING",
  //       });

  //       await payment.save();

  //       // Simulate payment gateway processing
  //       const paymentResult = await processPayment(payment);

  //       if (paymentResult.success) {
  //         // Update payment status
  //         payment.status = "COMPLETED";
  //         payment.gatewayTransactionId = paymentResult.transactionId;
  //         payment.gatewayResponse = paymentResult.response;
  //         await payment.save();

  //         // Update credit balances
  //         userCredits.purchasedCredits += actualCreditsToPurchase;
  //         userCredits.availableCredits += actualCreditsToPurchase;
  //         userCredits.totalCredits += actualCreditsToPurchase;
  //         await userCredits.save();

  //         // Create credit history record
  //         const creditHistory = new creditHistoryModel({
  //           userId,
  //           type: "PURCHASE",
  //           amount: actualCreditsToPurchase,
  //           description: `Purchased ${actualCreditsToPurchase} credit hours for $${adjustedAmount}`,
  //           paymentId,
  //           paymentAmount: adjustedAmount,
  //           paymentCurrency: "USD",
  //           paymentStatus: "COMPLETED",
  //           balanceAfter: userCredits.availableCredits,
  //         });

  //         await creditHistory.save();

  //         res.status(200).json({
  //           success: true,
  //           message: "Credits purchased successfully",
  //           data: {
  //             paymentId,
  //             amount: adjustedAmount,
  //             creditsPurchased: actualCreditsToPurchase,
  //             newBalance: userCredits.availableCredits,
  //             transactionId: paymentResult.transactionId,
  //             maxCreditsReached: userCredits.purchasedCredits >= userCredits.maxCreditsAllowed
  //           },
  //         });
  //       } else {
  //         // Payment failed
  //         payment.status = "FAILED";
  //         payment.errorMessage = paymentResult.error;
  //         payment.errorCode = paymentResult.errorCode;
  //         await payment.save();

  //         res.status(400).json({
  //           success: false,
  //           message: "Payment failed",
  //           error: paymentResult.error,
  //         });
  //       }
  //     } catch (error) {
  //       res.status(500).json({
  //         success: false,
  //         message: "Error processing credit purchase",
  //         error: error.message,
  //       });
  //     }
  //   }

  // Add earned credits (for completing tasks, referrals, etc.)
  async addEarnedCredits(userId, amount, description, taskId = null) {
    try {
      let userCredits = await creditModel.findOne({ userId });
      if (!userCredits) {
        userCredits = await initializeUserCredits(userId);
      }

      // Update credit balances
      userCredits.earnedCredits += amount;
      userCredits.availableCredits += amount;
      userCredits.totalCredits += amount;
      await userCredits.save();

      // Create credit history record
      const creditHistory = new creditHistoryModel({
        userId,
        type: "EARNED",
        amount,
        description,
        taskId,
        balanceAfter: userCredits.availableCredits,
      });

      await creditHistory.save();
      return userCredits;
    } catch (error) {
      throw error;
    }
  }

  async spendCredits(userId, amount, description, taskId = null) {
    try {
      let userCredits = await creditModel.findOne({ userId });
      if (!userCredits) {
        throw new Error("User credits not found");
      }

      // Check if user has enough credits
      if (userCredits.availableCredits < amount) {
        throw new Error("Insufficient credits");
      }

      // Update credit balances
      userCredits.spentCredits += amount;
      userCredits.availableCredits -= amount;
      await userCredits.save();

      // Create credit history record
      const creditHistory = new creditHistoryModel({
        userId,
        type: "SPENT",
        amount,
        description,
        taskId,
        balanceAfter: userCredits.availableCredits,
      });

      await creditHistory.save();
      return userCredits;
    } catch (error) {
      throw error;
    }
  }

  // Get credit history
  async getCreditHistory(req, res) {
    try {
      // #swagger.tags = ['Credits']
      // #swagger.description = 'Get credit transaction history with pagination and optional filtering'
      // #swagger.parameters['page'] = { description: 'Page number', type: 'number', default: 1 }
      // #swagger.parameters['limit'] = { description: 'Items per page', type: 'number', default: 10 }
      // #swagger.parameters['type'] = { description: 'Filter by type (PURCHASE, EARNED, SPENT)', type: 'string', enum: ['PURCHASE', 'EARNED', 'SPENT'] }

      const userId = req.user.id;
      const { page = 1, limit = 10, type } = req.query;

      const query = { userId };
      if (type) {
        query.type = type;
      }

      const skip = (page - 1) * limit;

      const history = await creditHistoryModel
        .find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .populate("taskId", "title description");

      const total = await creditHistoryModel.countDocuments(query);

      res.status(200).json({
        success: true,
        message: "Credit history retrieved successfully",
        data: {
          history,
          pagination: {
            currentPage: parseInt(page),
            totalPages: Math.ceil(total / limit),
            totalItems: total,
            itemsPerPage: parseInt(limit),
          },
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Error retrieving credit history",
        error: error.message,
      });
    }
  }

  // Get payment history
  async getPaymentHistory(req, res) {
    try {
      // #swagger.tags = ['Credits']
      // #swagger.description = 'Get payment transaction history with pagination and optional filtering'
      // #swagger.parameters['page'] = { description: 'Page number', type: 'number', default: 1 }
      // #swagger.parameters['limit'] = { description: 'Items per page', type: 'number', default: 10 }
      // #swagger.parameters['status'] = { description: 'Filter by status (PENDING, COMPLETED, FAILED, REFUNDED)', type: 'string', enum: ['PENDING', 'COMPLETED', 'FAILED', 'REFUNDED'] }

      const userId = req.user.id;
      const { page = 1, limit = 10, status } = req.query;

      const query = { userId };
      if (status) {
        query.status = status;
      }

      const skip = (page - 1) * limit;

      const payments = await paymentModel
        .find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit));

      const total = await paymentModel.countDocuments(query);

      res.status(200).json({
        success: true,
        message: "Payment history retrieved successfully",
        data: {
          payments,
          pagination: {
            currentPage: parseInt(page),
            totalPages: Math.ceil(total / limit),
            totalItems: total,
            itemsPerPage: parseInt(limit),
          },
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Error retrieving payment history",
        error: error.message,
      });
    }
  }

  // Get credit packages/pricing
  //   async getCreditPackages(req, res) {
  //     try {
  //       // #swagger.tags = ['Credits']
  //       // #swagger.description = 'Get available credit packages for purchase'

  //       const packages = [
  //         {
  //           id: 1,
  //           name: "Basic Package",
  //           credits: 5,
  //           price: 100,
  //           currency: "USD",
  //           description: "5 credit hours for $100",
  //           popular: false,
  //         },
  //         {
  //           id: 2,
  //           name: "Standard Package",
  //           credits: 15,
  //           price: 280,
  //           currency: "USD",
  //           description: "15 credit hours for $280 (Save $20)",
  //           popular: true,
  //         },
  //         {
  //           id: 3,
  //           name: "Premium Package",
  //           credits: 30,
  //           price: 540,
  //           currency: "USD",
  //           description: "30 credit hours for $540 (Save $60)",
  //           popular: false,
  //         },
  //       ];

  //       res.status(200).json({
  //         success: true,
  //         message: "Credit packages retrieved successfully",
  //         data: packages,
  //       });
  //     } catch (error) {
  //       res.status(500).json({
  //         success: false,
  //         message: "Error retrieving credit packages",
  //         error: error.message,
  //       });
  //     }
  //   }

  // Reset user credits (for testing or admin purposes)
  async resetUserCredits(req, res) {
    try {
      // #swagger.tags = ['Credits']
      // #swagger.description = 'Reset user credits to zero (for testing or admin purposes)'

      const userId = req.user.id;

      let userCredits = await creditModel.findOne({ userId });
      if (!userCredits) {
        userCredits = await initializeUserCredits(userId);
      }

      // Store old values for history
      const oldPurchasedCredits = userCredits.purchasedCredits;
      const oldEarnedCredits = userCredits.earnedCredits;
      const oldSpentCredits = userCredits.spentCredits;

      // Reset all credit balances to zero
      userCredits.purchasedCredits = 0;
      userCredits.earnedCredits = 0;
      userCredits.spentCredits = 0;
      userCredits.availableCredits = 0;
      userCredits.totalCredits = 0;
      await userCredits.save();

      // Create credit history record for reset
      const creditHistory = new creditHistoryModel({
        userId,
        type: "SPENT", // Using SPENT type for reset
        amount: oldPurchasedCredits + oldEarnedCredits,
        description: `Credits reset by admin. Previous: ${oldPurchasedCredits} purchased, ${oldEarnedCredits} earned, ${oldSpentCredits} spent`,
        balanceAfter: 0,
      });

      await creditHistory.save();

      res.status(200).json({
        success: true,
        message: "User credits reset successfully",
        data: {
          previousCredits: {
            purchased: oldPurchasedCredits,
            earned: oldEarnedCredits,
            spent: oldSpentCredits,
            total: oldPurchasedCredits + oldEarnedCredits,
          },
          currentCredits: {
            purchased: 0,
            earned: 0,
            spent: 0,
            available: 0,
            total: 0,
          },
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Error resetting user credits",
        error: error.message,
      });
    }
  }

  // Create Stripe Checkout Session for credit purchase
  // async createCheckoutSession(req, res) {
  //   try {
  //     // #swagger.tags = ['Credits']
  //     // #swagger.description = 'Create a Stripe Checkout Session for credit purchase (5 credits for $100)'
  //     /*  #swagger.requestBody = {
  //           required: false,
  //           content: {
  //               "application/json": {
  //                   schema: {
  //                       type: "object",
  //                       properties: {
  //                           successUrl: {
  //                               type: "string",
  //                               description: "Custom success URL (optional)",
  //                               example: "https://yourapp.com/success"
  //                           },
  //                           cancelUrl: {
  //                               type: "string",
  //                               description: "Custom cancel URL (optional)",
  //                               example: "https://yourapp.com/cancel"
  //                           }
  //                       }
  //                   }
  //               }
  //           }
  //       } 
  //     */

  //     const userId = req.user.id;
  //     const userEmail = req.user.email;
  //     // const { successUrl, cancelUrl } = req.body;

  //     // Use predefined Stripe price ID for $100 package
  //     const priceId = process.env.STRIPE_BASIC_PRICE_ID; // $100 for 5 credits

  //     if (!priceId) {
  //       return res.status(500).json({
  //         success: false,
  //         message: "Stripe price ID not configured",
  //       });
  //     }

  //     // Create Stripe Checkout Session
  //     const session = await stripe.checkout.sessions.create({
  //       mode: "payment",
  //       payment_method_types: ["card"],
  //       line_items: [
  //         {
  //           price: priceId,
  //           quantity: 1,
  //         },
  //       ],
  //       customer_email: userEmail,
  //       success_url:
  //         "http://localhost:3000/payment-success?session_id={CHECKOUT_SESSION_ID}",
  //       cancel_url: "http://localhost:3000/payment-cancel",
  //       metadata: {
  //         userId: userId.toString(),
  //         credits: "5",
  //         packageId: "1",
  //       },
  //     });

  //     res.json({ url: session.url });
  //   } catch (error) {
  //     res.status(500).json({ success: false, message: error.message });
  //   }
  // }

  async createCheckoutSession(req, res) {
    try {
      // #swagger.tags = ['Credits']
      // #swagger.description = 'Create a Stripe Checkout Session for credit purchase'
      // #swagger.parameters['plan'] = { description: 'Plan name (start, growth, hustler)', type: 'string', enum: ['start', 'growth', 'hustler','pro','team'] }

      const userId = req.user.id;
      const userEmail = req.user.email;
      const { plan } = req.body; // expect plan key like 'start', 'growth', etc.
  
      // Define available plans
      const plans = {
        start: {
          credits: 5,
          priceId: process.env.STRIPE_START_PRICE_ID, // $4.99
          packageId: '1',
        },
        growth: {
          credits: 15,
          priceId: process.env.STRIPE_GROWTH_PRICE_ID, // $12.99
          packageId: '2',
        },
        hustler: {
          credits: 30,
          priceId: process.env.STRIPE_HUSTLER_PRICE_ID, // $22.99
          packageId: '3',
        },
        pro: {
          credits: 75,
          priceId: process.env.STRIPE_PRO_PRICE_ID, // $49.99
          packageId: '4',
        },
        team: {
          credits: 200,
          priceId: process.env.STRIPE_TEAM_PRICE_ID, // $119.99
          packageId: '5',
        },
      };
  
      if (!plans[plan]) {
        return res.status(400).json({
          success: false,
          message: "Invalid plan selected",
        });
      }
  
      const selectedPlan = plans[plan];
  
      if (!selectedPlan.priceId) {
        return res.status(500).json({
          success: false,
          message: `Stripe price ID for ${plan} not configured`,
        });
      }
  
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        payment_method_types: ["card"],
        line_items: [
          {
            price: selectedPlan.priceId,
            quantity: 1,
          },
        ],
        customer_email: userEmail,
        success_url:
          "http://localhost:3000/payment-success?session_id={CHECKOUT_SESSION_ID}",
        cancel_url: "http://localhost:3000/payment-cancel",
        metadata: {
          userId: userId.toString(),
          credits: selectedPlan.credits.toString(),
          packageId: selectedPlan.packageId,
        },
      });
  
      return res.json({ url: session.url });
    } catch (error) {
      console.error("Checkout session error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }
  

  // Direct card payment using Payment Intent
  // async createPaymentIntent(req, res) {
  //   try {
  //     // #swagger.tags = ['Credits']
  //     // #swagger.description = 'Create a Payment Intent for direct card payment (5 credits for $100)'
  //     /*  #swagger.requestBody = {
  //           required: true,
  //           content: {
  //               "application/json": {
  //                   schema: {
  //                       type: "object",
  //                       properties: {
  //                           paymentMethodId: {
  //                               type: "string",
  //                               description: "Stripe Payment Method ID",
  //                               example: "pm_1234567890"
  //                           },
  //                           savePaymentMethod: {
  //                               type: "boolean",
  //                               description: "Whether to save payment method for future use",
  //                               default: false
  //                           }
  //                       },
  //                       required: ["paymentMethodId"]
  //                   }
  //               }
  //           }
  //       }
  //     */

  //     const userId = req.user.id;
  //     const userEmail = req.user.email;
  //     const { paymentMethodId, savePaymentMethod = false } = req.body;

  //     if (!paymentMethodId) {
  //       return res.status(400).json({
  //         success: false,
  //         message: "Payment method ID is required"
  //       });
  //     }

  //     // Fixed pricing: $100 = 5 credits
  //     const amount = 10000; // $100 in cents
  //     const creditsToPurchase = 5;

  //     // Check current user credits
  //     let userCredits = await creditModel.findOne({ userId });
  //     if (!userCredits) {
  //       userCredits = await initializeUserCredits(userId);
  //     }

  //     // Check if user already has maximum credits
  //     if (userCredits.purchasedCredits >= userCredits.maxCreditsAllowed) {
  //       return res.status(400).json({
  //         success: false,
  //         message: "Maximum credit limit reached",
  //         error: `You can only purchase up to ${userCredits.maxCreditsAllowed} credits. You already have ${userCredits.purchasedCredits} credits.`,
  //         currentCredits: userCredits.purchasedCredits,
  //         maxAllowed: userCredits.maxCreditsAllowed
  //       });
  //     }

  //     // Calculate how many credits user can still purchase
  //     const remainingCredits = userCredits.maxCreditsAllowed - userCredits.purchasedCredits;
  //     const actualCreditsToPurchase = Math.min(creditsToPurchase, remainingCredits);

  //     // If user can't purchase the full 5 credits, adjust the amount
  //     const adjustedAmount = Math.round((actualCreditsToPurchase / creditsToPurchase) * amount);

  //     // Create or get Stripe customer
  //     let customer;
  //     const existingCustomers = await stripe.customers.list({
  //       email: userEmail,
  //       limit: 1
  //     });

  //     if (existingCustomers.data.length > 0) {
  //       customer = existingCustomers.data[0];
  //     } else {
  //       customer = await stripe.customers.create({
  //         email: userEmail,
  //         metadata: { userId: userId.toString() }
  //       });
  //     }

  //     // Create Payment Intent
  //     const paymentIntent = await stripe.paymentIntents.create({
  //       amount: adjustedAmount,
  //       currency: 'usd',
  //       customer: customer.id,
  //       payment_method: paymentMethodId,
  //       confirm: true,
  //       return_url: 'http://localhost:3000/payment-success',
  //       metadata: {
  //         userId: userId.toString(),
  //         credits: actualCreditsToPurchase.toString(),
  //         packageId: '1',
  //       },
  //       setup_future_usage: savePaymentMethod ? 'off_session' : undefined,
  //     });

  //     if (paymentIntent.status === 'succeeded') {
  //       // Payment successful - update credits immediately
  //       const paymentId = paymentIntent.id;
  //       const paymentAmount = adjustedAmount / 100; // Convert from cents

  //       // Update credit balances
  //       userCredits.purchasedCredits += actualCreditsToPurchase;
  //       userCredits.availableCredits += actualCreditsToPurchase;
  //       userCredits.totalCredits += actualCreditsToPurchase;
  //       await userCredits.save();

  //       // Create payment record
  //       const payment = new paymentModel({
  //         userId,
  //         paymentId,
  //         amount: paymentAmount,
  //         currency: "USD",
  //         creditsPurchased: actualCreditsToPurchase,
  //         paymentMethod: 'STRIPE_PAYMENT_INTENT',
  //         billingDetails: { email: userEmail },
  //         status: "COMPLETED",
  //         gatewayTransactionId: paymentId,
  //         gatewayResponse: paymentIntent,
  //       });
  //       await payment.save();

  //       // Create credit history record
  //       const creditHistory = new creditHistoryModel({
  //         userId,
  //         type: "PURCHASE",
  //         amount: actualCreditsToPurchase,
  //         description: `Purchased ${actualCreditsToPurchase} credit hours for $${paymentAmount} via direct payment`,
  //         paymentId,
  //         paymentAmount: paymentAmount,
  //         paymentCurrency: "USD",
  //         paymentStatus: "COMPLETED",
  //         balanceAfter: userCredits.availableCredits,
  //       });
  //       await creditHistory.save();

  //       return res.status(200).json({
  //         success: true,
  //         message: "Payment successful! Credits added to your account.",
  //         data: {
  //           paymentId,
  //           amount: paymentAmount,
  //           creditsPurchased: actualCreditsToPurchase,
  //           newBalance: userCredits.availableCredits,
  //           maxCreditsReached: userCredits.purchasedCredits >= userCredits.maxCreditsAllowed
  //         }
  //       });
  //     } else if (paymentIntent.status === 'requires_action') {
  //       // Payment requires additional authentication (3D Secure, etc.)
  //       return res.status(200).json({
  //         success: true,
  //         requiresAction: true,
  //         paymentIntentClientSecret: paymentIntent.client_secret,
  //         message: "Payment requires additional authentication"
  //       });
  //     } else {
  //       // Payment failed
  //       return res.status(400).json({
  //         success: false,
  //         message: "Payment failed",
  //         error: paymentIntent.last_payment_error?.message || "Payment could not be processed"
  //       });
  //     }
  //   } catch (error) {
  //     console.error('Payment Intent error:', error);
  //     res.status(500).json({
  //       success: false,
  //       message: error.message
  //     });
  //   }
  // }

  // // Confirm Payment Intent after authentication
  // async confirmPaymentIntent(req, res) {
  //   try {
  //     // #swagger.tags = ['Credits']
  //     // #swagger.description = 'Confirm Payment Intent after additional authentication'
  //     /*  #swagger.requestBody = {
  //           required: true,
  //           content: {
  //               "application/json": {
  //                   schema: {
  //                       type: "object",
  //                       properties: {
  //                           paymentIntentId: {
  //                               type: "string",
  //                               description: "Payment Intent ID",
  //                               example: "pi_1234567890"
  //                           }
  //                       },
  //                       required: ["paymentIntentId"]
  //                   }
  //               }
  //           }
  //       }
  //     */

  //     const userId = req.user.id;
  //     const { paymentIntentId } = req.body;

  //     if (!paymentIntentId) {
  //       return res.status(400).json({
  //         success: false,
  //         message: "Payment Intent ID is required"
  //       });
  //     }

  //     // Retrieve the Payment Intent
  //     const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

  //     if (paymentIntent.status === 'succeeded') {
  //       // Payment successful - update credits
  //       const credits = parseInt(paymentIntent.metadata.credits) || 5;
  //       const paymentAmount = paymentIntent.amount / 100; // Convert from cents
  //       const paymentId = paymentIntent.id;

  //       // Find or initialize user credits
  //       let userCredits = await creditModel.findOne({ userId });
  //       if (!userCredits) {
  //         userCredits = await initializeUserCredits(userId);
  //       }

  //       // Update credit balances
  //       userCredits.purchasedCredits += credits;
  //       userCredits.availableCredits += credits;
  //       userCredits.totalCredits += credits;
  //       await userCredits.save();

  //       // Create payment record
  //       const payment = new paymentModel({
  //         userId,
  //         paymentId,
  //         amount: paymentAmount,
  //         currency: "USD",
  //         creditsPurchased: credits,
  //         paymentMethod: 'STRIPE_PAYMENT_INTENT',
  //         billingDetails: { email: req.user.email },
  //         status: "COMPLETED",
  //         gatewayTransactionId: paymentId,
  //         gatewayResponse: paymentIntent,
  //       });
  //       await payment.save();

  //       // Create credit history record
  //       const creditHistory = new creditHistoryModel({
  //         userId,
  //         type: "PURCHASE",
  //         amount: credits,
  //         description: `Purchased ${credits} credit hours for $${paymentAmount} via direct payment`,
  //         paymentId,
  //         paymentAmount: paymentAmount,
  //         paymentCurrency: "USD",
  //         paymentStatus: "COMPLETED",
  //         balanceAfter: userCredits.availableCredits,
  //       });
  //       await creditHistory.save();

  //       return res.status(200).json({
  //         success: true,
  //         message: "Payment confirmed! Credits added to your account.",
  //         data: {
  //           paymentId,
  //           amount: paymentAmount,
  //           creditsPurchased: credits,
  //           newBalance: userCredits.availableCredits
  //         }
  //       });
  //     } else {
  //       return res.status(400).json({
  //         success: false,
  //         message: "Payment not successful",
  //         status: paymentIntent.status
  //       });
  //     }
  //   } catch (error) {
  //     console.error('Confirm Payment Intent error:', error);
  //     res.status(500).json({
  //       success: false,
  //       message: error.message
  //     });
  //   }
  // }

  // // Get saved payment methods for user
  // async getSavedPaymentMethods(req, res) {
  //   try {
  //     // #swagger.tags = ['Credits']
  //     // #swagger.description = 'Get user\'s saved payment methods'

  //     const userId = req.user.id;
  //     const userEmail = req.user.email;

  //     // Find Stripe customer
  //     const customers = await stripe.customers.list({
  //       email: userEmail,
  //       limit: 1
  //     });

  //     if (customers.data.length === 0) {
  //       return res.status(200).json({
  //         success: true,
  //         data: {
  //           paymentMethods: []
  //         }
  //       });
  //     }

  //     const customer = customers.data[0];

  //     // Get saved payment methods
  //     const paymentMethods = await stripe.paymentMethods.list({
  //       customer: customer.id,
  //       type: 'card'
  //     });

  //     const formattedPaymentMethods = paymentMethods.data.map(pm => ({
  //       id: pm.id,
  //       type: pm.type,
  //       card: {
  //         brand: pm.card.brand,
  //         last4: pm.card.last4,
  //         expMonth: pm.card.exp_month,
  //         expYear: pm.card.exp_year
  //       }
  //     }));

  //     res.status(200).json({
  //       success: true,
  //       data: {
  //         paymentMethods: formattedPaymentMethods
  //       }
  //     });
  //   } catch (error) {
  //     console.error('Get payment methods error:', error);
  //     res.status(500).json({
  //       success: false,
  //       message: error.message
  //     });
  //   }
  // }

  // // Delete saved payment method
  // async deletePaymentMethod(req, res) {
  //   try {
  //     // #swagger.tags = ['Credits']
  //     // #swagger.description = 'Delete a saved payment method'
  //     /*  #swagger.requestBody = {
  //           required: true,
  //           content: {
  //               "application/json": {
  //                   schema: {
  //                       type: "object",
  //                       properties: {
  //                           paymentMethodId: {
  //                               type: "string",
  //                               description: "Payment Method ID to delete",
  //                               example: "pm_1234567890"
  //                           }
  //                       },
  //                       required: ["paymentMethodId"]
  //                   }
  //               }
  //           }
  //       }
  //     */

  //     const { paymentMethodId } = req.body;

  //     if (!paymentMethodId) {
  //       return res.status(400).json({
  //         success: false,
  //         message: "Payment Method ID is required"
  //       });
  //     }

  //     // Detach the payment method from customer
  //     await stripe.paymentMethods.detach(paymentMethodId);

  //     res.status(200).json({
  //       success: true,
  //       message: "Payment method deleted successfully"
  //     });
  //   } catch (error) {
  //     console.error('Delete payment method error:', error);
  //     res.status(500).json({
  //       success: false,
  //       message: error.message
  //     });
  //   }
  // }

  // Stripe webhook handler
  
  
  
  // async handleWebhook(req, res) {
  //   console.log("=== Webhook Handler Called ===,", req.body);

  //   // #swagger.tags = ['Credits']
  //   // #swagger.description = 'Handle Stripe Webhook events'
  //   // #swagger.ignore = true

  //   const event = req.body;

  //   console.log("Received webhook event:", event.type);

  //   // Handle checkout.session.completed event
  //   if (event.type === "checkout.session.completed") {
  //     try {
  //       const session = event.data.object;

  //       // Check if session has metadata
  //       if (!session.metadata || !session.metadata.userId) {
  //         console.log("Checkout session missing metadata or userId, skipping");
  //         return res.json({ received: true });
  //       }

  //       const userId = session.metadata.userId;
  //       const credits = parseInt(session.metadata.credits) || 5;
  //       const amount = session.amount_total / 100; // Convert from cents
  //       const paymentId = session.id;
  //       const customerEmail =
  //         session.customer_details?.email || session.customer_email;

  //       console.log("Processing checkout session:", {
  //         userId,
  //         credits,
  //         amount,
  //         paymentId,
  //       });

  //       // Find or initialize user credits
  //       let userCredits = await creditModel.findOne({ userId });
  //       if (!userCredits) {
  //         userCredits = await initializeUserCredits(userId);
  //       }

  //       // Update credit balances
  //       userCredits.purchasedCredits += credits;
  //       userCredits.availableCredits += credits;
  //       userCredits.totalCredits += credits;
  //       await userCredits.save();

  //       // Create payment record
  //       const payment = new paymentModel({
  //         userId,
  //         paymentId,
  //         amount,
  //         currency: "USD",
  //         creditsPurchased: credits,
  //         paymentMethod: "STRIPE_CHECKOUT",
  //         billingDetails: { email: customerEmail },
  //         status: "COMPLETED",
  //         gatewayTransactionId: paymentId,
  //         gatewayResponse: session,
  //       });
  //       await payment.save();

  //       // Create credit history record
  //       const creditHistory = new creditHistoryModel({
  //         userId,
  //         type: "PURCHASE",
  //         amount: credits,
  //         description: `Purchased ${credits} credit hours for $${amount} via Stripe Checkout`,
  //         paymentId,
  //         paymentAmount: amount,
  //         paymentCurrency: "USD",
  //         paymentStatus: "COMPLETED",
  //         balanceAfter: userCredits.availableCredits,
  //       });
  //       await creditHistory.save();

  //       console.log(
  //         "Successfully processed checkout session for user:",
  //         userId
  //       );
  //     } catch (error) {
  //       console.error("Error processing checkout session:", error);
  //       return res.json({ received: true });
  //     }
  //   }

  //   // Handle subscription events (for recurring payments)
  //   if (
  //     event.type === "customer.subscription.created" ||
  //     event.type === "invoice.payment_succeeded"
  //   ) {
  //     let subscription;

  //     try {
  //       if (event.type === "customer.subscription.created") {
  //         subscription = event.data.object;
  //       } else if (event.type === "invoice.payment_succeeded") {
  //         // Get the subscription from the invoice
  //         const invoice = event.data.object;
  //         if (!invoice.subscription) {
  //           console.log("Invoice does not have subscription ID, skipping");
  //           return res.json({ received: true });
  //         }
  //         subscription = await stripe.subscriptions.retrieve(
  //           invoice.subscription
  //         );
  //       }

  //       // Check if subscription has metadata
  //       if (!subscription.metadata || !subscription.metadata.userId) {
  //         console.log("Subscription missing metadata or userId, skipping");
  //         return res.json({ received: true });
  //       }

  //       const userId = subscription.metadata.userId;
  //       const credits = parseInt(subscription.metadata.credits) || 5;
  //       const amount = subscription.items.data[0].price.unit_amount / 100; // Convert from cents
  //       const paymentId = subscription.id;
  //       const customerEmail =
  //         subscription.customer_email || subscription.customer;

  //       console.log("Processing subscription:", {
  //         userId,
  //         credits,
  //         amount,
  //         paymentId,
  //       });

  //       // Find or initialize user credits
  //       let userCredits = await creditModel.findOne({ userId });
  //       if (!userCredits) {
  //         userCredits = await initializeUserCredits(userId);
  //       }

  //       // Update credit balances
  //       userCredits.purchasedCredits += credits;
  //       userCredits.availableCredits += credits;
  //       userCredits.totalCredits += credits;
  //       await userCredits.save();

  //       // Create payment record
  //       const payment = new paymentModel({
  //         userId,
  //         paymentId,
  //         amount,
  //         currency: "USD",
  //         creditsPurchased: credits,
  //         paymentMethod: "STRIPE_SUBSCRIPTION",
  //         billingDetails: { email: customerEmail },
  //         status: "COMPLETED",
  //         gatewayTransactionId: paymentId,
  //         gatewayResponse: subscription,
  //       });
  //       await payment.save();

  //       // Create credit history record
  //       const creditHistory = new creditHistoryModel({
  //         userId,
  //         type: "PURCHASE",
  //         amount: credits,
  //         description: `Purchased ${credits} credit hours for $${amount} via Stripe Subscription`,
  //         paymentId,
  //         paymentAmount: amount,
  //         paymentCurrency: "USD",
  //         paymentStatus: "COMPLETED",
  //         balanceAfter: userCredits.availableCredits,
  //       });
  //       await creditHistory.save();

  //       console.log("Successfully processed subscription for user:", userId);
  //     } catch (error) {
  //       console.error("Error processing subscription:", error);
  //       return res.json({ received: true });
  //     }
  //   }

  //   console.log("=== Webhook Handler Completed ===");
  //   return res.status(200).json({ received: true });
  // }


  async handleWebhook(req, res) {
    console.log("=== Webhook Handler Called ===");
     console.log("=== Webhook Handler Called ===,", req.body);

    //  #swagger.tags = ['Credits']
    //  #swagger.description = 'Handle Stripe Webhook events'
    //   #swagger.ignore = true
    
    const event = req.body;
  
    console.log("Received webhook event:", event.type);
  
    if (event.type === "checkout.session.completed") {
      try {
        const session = event.data.object;
  
        if (!session.metadata || !session.metadata.userId) {
          console.warn("Missing metadata or userId in session");
          return res.json({ received: true });
        }
  
        const userId = session.metadata.userId;
        const credits = parseInt(session.metadata.credits) || 0;
        const packageId = session.metadata.packageId || "N/A";
        const amount = session.amount_total
          ? session.amount_total / 100
          : 0;
  
        const paymentId = session.id;
        const customerEmail =
          session.customer_details?.email || session.customer_email || "";
  
        console.log("Processing checkout session:", {
          userId,
          credits,
          amount,
          paymentId,
          packageId,
        });
  
        if (credits <= 0) {
          console.warn("Invalid credit amount, skipping update");
          return res.json({ received: true });
        }
  
        let userCredits = await creditModel.findOne({ userId });
        if (!userCredits) {
          userCredits = await initializeUserCredits(userId);
        }
  
        userCredits.purchasedCredits += credits;
        userCredits.availableCredits += credits;
        userCredits.totalCredits += credits;
        await userCredits.save();
  
        await new paymentModel({
          userId,
          paymentId,
          amount,
          currency: "USD",
          creditsPurchased: credits,
          paymentMethod: "STRIPE_CHECKOUT",
          billingDetails: { email: customerEmail },
          status: "COMPLETED",
          gatewayTransactionId: paymentId,
          gatewayResponse: session,
        }).save();
  
        await new creditHistoryModel({
          userId,
          type: "PURCHASE",
          amount: credits,
          description: `Purchased ${credits} credit hours for $${amount} via Stripe Checkout (Package ${packageId})`,
          paymentId,
          paymentAmount: amount,
          paymentCurrency: "USD",
          paymentStatus: "COMPLETED",
          balanceAfter: userCredits.availableCredits,
        }).save();
  
        console.log("Checkout session processed successfully for:", userId);
      } catch (error) {
        console.error("Error processing checkout session:", error);
        return res.json({ received: true });
      }
    }
  
    // Optional: handle subscription-based credit packages
    if (
      event.type === "customer.subscription.created" ||
      event.type === "invoice.payment_succeeded"
    ) {
      let subscription;
  
      try {
        if (event.type === "customer.subscription.created") {
          subscription = event.data.object;
        } else if (event.type === "invoice.payment_succeeded") {
          const invoice = event.data.object;
          if (!invoice.subscription) {
            console.log("Invoice does not have subscription ID, skipping");
            return res.json({ received: true });
          }
          subscription = await stripe.subscriptions.retrieve(invoice.subscription);
        }
  
        if (!subscription.metadata || !subscription.metadata.userId) {
          console.warn("Subscription metadata missing userId");
          return res.json({ received: true });
        }
  
        const userId = subscription.metadata.userId;
        const credits = parseInt(subscription.metadata.credits) || 0;
        const amount = subscription.items.data[0].price.unit_amount / 100;
        const paymentId = subscription.id;
        const customerEmail =
          subscription.customer_email || subscription.customer || "";
  
        if (credits <= 0) {
          console.warn("Invalid credit amount in subscription");
          return res.json({ received: true });
        }
  
        let userCredits = await creditModel.findOne({ userId });
        if (!userCredits) {
          userCredits = await initializeUserCredits(userId);
        }
  
        userCredits.purchasedCredits += credits;
        userCredits.availableCredits += credits;
        userCredits.totalCredits += credits;
        await userCredits.save();
  
        await new paymentModel({
          userId,
          paymentId,
          amount,
          currency: "USD",
          creditsPurchased: credits,
          paymentMethod: "STRIPE_SUBSCRIPTION",
          billingDetails: { email: customerEmail },
          status: "COMPLETED",
          gatewayTransactionId: paymentId,
          gatewayResponse: subscription,
        }).save();
  
        await new creditHistoryModel({
          userId,
          type: "PURCHASE",
          amount: credits,
          description: `Purchased ${credits} credit hours for $${amount} via Stripe Subscription`,
          paymentId,
          paymentAmount: amount,
          paymentCurrency: "USD",
          paymentStatus: "COMPLETED",
          balanceAfter: userCredits.availableCredits,
        }).save();
  
        console.log("Successfully processed subscription for user:", userId);
      } catch (error) {
        console.error("Error processing subscription:", error);
        return res.json({ received: true });
      }
    }
  
    console.log("=== Webhook Handler Completed ===");
    return res.status(200).json({ received: true });
  }
  
}

module.exports = new CreditController();
