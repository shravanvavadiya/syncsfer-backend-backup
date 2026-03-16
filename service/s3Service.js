require("dotenv").config();
const AWS = require("aws-sdk");
require("aws-sdk/lib/maintenance_mode_message").suppress = true;
const fs = require("fs")

const s3 = new AWS.S3({
  credentials: {
    accessKeyId: process.env.AWS_ACCESSKEY,
    secretAccessKey: process.env.AWS_SECRET_ACCESSKEY,
  },
  region: process.env.AWS_REGION,
});

exports.uploadSingleImage = async (file) => {
  try {
    let fileBuffer;
    if (file.path) {
      fileBuffer = fs.readFileSync(file.path); // --- buffer create karva
    }

    const uploadParams = {
      Bucket: process.env.AWS_BUCKET,
      ACL: "public-read",
      Key: `${new Date().valueOf()}_${
        file.originalname ?? file[0]?.originalname
      }`,
      Body: file?.buffer ?? file[0]?.buffer ?? fileBuffer,
      ContentType: file?.mimetype ?? file[0]?.mimetype,
    };

    // this.s3.upload(uploadParams, (err, data) => {
    //   if (err) {
    //     console.log("Error uploading file:", err);
    //   } else {
    //     console.log("File uploaded successfully.Url:-", data.Location);
    //     return data?.Location
    //   }
    // });
    const result = await s3.upload(uploadParams).promise();
    console.log("result?.Location===>",result?.Location);
    
    return result?.Location;
  } catch (error) {
    console.log("Failed to upload file to S3.", error);
  }
};

