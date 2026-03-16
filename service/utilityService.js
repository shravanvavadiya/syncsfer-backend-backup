exports.generateOtp = (n) => {
  // Generate a random OTP with n digits
  // For n=4, generates a number between 1000 and 9999
  const min = Math.pow(10, n - 1); // e.g., for n=4, min = 1000
  const max = Math.pow(10, n) - 1; // e.g., for n=4, max = 9999
  const otp = Math.floor(Math.random() * (max - min + 1)) + min;
  return otp;
};

exports.otpExpireTime = () => {
  var expireTimeAdd = 10 * 60 * 1000;
  return Date.now() + expireTimeAdd;
};
