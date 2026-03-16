const multer = require("multer");

const { mkdirSync, existsSync } = require('fs')

const makeDirectory = (directoryPath) => {
  if (!existsSync(directoryPath)) {
    mkdirSync(directoryPath, { recursive: true });
  }
}
const syncsferFilePath = "/var/www/html/syncsfer-file"

exports.uploadSingleFile = () => {

  const fileStorage = multer.diskStorage({
    destination: function (req, file, cb) {
      makeDirectory(syncsferFilePath)
      cb(null, syncsferFilePath);
    },
    filename: function (req, file, cb) {
      const uniqueSuffix = Date.now() + Math.round(Math.random() * 1e9);

      var fileNameData = file.originalname.split(".")
      cb(null, fileNameData[0] + "_" + uniqueSuffix + "." + fileNameData[1]);
    },
  });

  const upload = multer({
    storage: fileStorage,
    limits: { fileSize: 2 * 1024 * 1024 },
  }).single('profileImage')
  return upload
};

exports.singleFileName = (file) => {
  var fileNames = process.env.IMAGE_PATH + (file.filename ?? file[0]?.filename);
  return fileNames;
}

exports.uploadReportImage = () => {

  const fileStorage = multer.diskStorage({
    destination: function (req, file, cb) {
      makeDirectory(syncsferFilePath)
      cb(null, syncsferFilePath);
    },
    filename: function (req, file, cb) {
      const uniqueSuffix = Date.now() + Math.round(Math.random() * 1e9);

      var fileNameData = file.originalname.split(".")
      cb(null, fileNameData[0] + "_" + uniqueSuffix + "." + fileNameData[1]);
    },
  });

  const upload = multer({
    storage: fileStorage,
    limits: { fileSize: 2 * 1024 * 1024 },
  }).single('image')
  return upload
};
