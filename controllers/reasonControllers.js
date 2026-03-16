const reasonModel = require("../models/reasonModel");
const { findUserById } = require("./userControllers");

exports.createReason = async (req, res, next) => {
    try {
        // #swagger.autoBody = false
        // #swagger.autoQuery = false

        // #swagger.tags = ['Reason']
        /* #swagger.security = [{
                "bearerAuth": []
        }] */
        /*  #swagger.parameters['name'] = {
                in: 'query',
                type: 'string',
                required: true
        } */
        const userId = req.user._id;
        const userDetails = await findUserById(userId, res);

        const name = req.query.name;

        if (userDetails?.role != "Admin") {
            return res.status(400).json({
                message: "Only Admin Can Add interest Reason",
            });
        }

        const findCategory = await reasonModel.findOne({ name: name });
        if (findCategory) {
            return res.status(404).json({
                message: "This Reason Already Created",
            });
        }

        const create = await reasonModel.create({ name: name });

        res.status(200).json({
            status: true,
            message: "Reason Created Successfully",
            data: create,
        });
    } catch (error) {
        console.log("createReason--error  ======>   ", error);
        res.status(500).json({ status: false, error: error.message });
    }
};

exports.getAllReason = async (req, res, next) => {
    try {
        // #swagger.autoBody = false
        // #swagger.autoQuery = false

        // #swagger.tags = ['Reason']
        /*  #swagger.security = [{
            bearerAuth: []
        }] */
        /*  #swagger.parameters['searchName'] = {
                in: 'query',
                type: 'string',
                required: false
        } */


        // const userId = req.user._id;
        // const userDetails = await findUserById(userId, res);

        const searchName = req.query.searchName;

        const findAll = await reasonModel
            .find({ name: RegExp(searchName, "i") }).lean()
        const totalRecord = await reasonModel.countDocuments({ name: RegExp(searchName, "i") });

        res.status(200).json({
            status: true,
            data: findAll,
            totalRecord: totalRecord || 0,
        });
    } catch (error) {
        console.log("getAllInterest--error===>", error);
        res.status(500).json({ status: false, error: error.message });
    }
};