const app = require("./app")
const http = require("http")
const server = http.createServer(app)
const { Server } = require("socket.io");

const io = new Server(server, {
    cors: {
        origin: "*"
    },
});
global.io = io;
require('./service/socket')(io)

const dbConnect = require("./dbConfig/dbConnect")
dbConnect()
const PORT = process.env.PORT
server.listen(PORT, () => {
    console.log("start server :-->", PORT);
})