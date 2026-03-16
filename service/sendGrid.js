const sendgridMail = require("@sendgrid/mail");

sendgridMail.setApiKey(process.env.SENDGRID_API_KEY);

exports.sendEmailWithTemplate = async (recipientEmail, subject, otp) => {
  try {
    console.log("process.env.ACHIVAR_EMAIL_SENDER===>", process.env.ACHIVAR_EMAIL_SENDER);
    console.log("recipientEmail===>", recipientEmail);

    await sendgridMail.send({
      from: {
        email: process.env.ACHIVAR_EMAIL_SENDER,
        name: process.env.ACHIVAR_EMAIL_NAME,
      },
      to: recipientEmail,
      subject: subject,
      text: "Your App SignUp And Login OTP",
      html: `<div style="font-family: Helvetica,Arial,sans-serif;max-width:600px; margin:auto;overflow:auto;line-height:2">
                <div style="margin:50px auto;width:70%;padding:20px 0">
                <div style="border-bottom:1px solid #eee">
                <a href="" style="font-size:1.4em;color: #00466a;text-decoration:none;font-weight:600">Syncsfer App OTP Request</a>
                </div>
                <p>Thank you for choosing Syncsfer App. Use the following OTP For verification.</p>
                <h2 style="background: #00466a;margin: 0 auto;width: 100%; text-align: center;padding: 0 10px;color: #fff;border-radius: 4px;">${otp}</h2>
                </div>
                </div>`,
      // dynamicTemplateData: templateData,
      // templateId,
    })
    console.log();
  } catch (error) {
    console.error("error email", error);
    console.error("body", error.response.body);
  }
};

exports.sendEmailOTP = async (email, otp) => {
  return this.sendEmailWithTemplate(email, "OTP", otp);
};
