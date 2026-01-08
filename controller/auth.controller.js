const AuthSchema = require("../schema/auth.schema")
const CustomErrorHandler = require("../utils/custom-error-handler")
const bcrypt = require("bcryptjs")
const emailSender = require("../utils/email-sender")
const {accessToken, refreshToken} = require("../utils/token-generator")




const register = async (req, res, next) => {
    try {
        const {username, email, password} = req.body

        const foundedUser = await AuthSchema.findOne({email})

        if(foundedUser){
            throw CustomErrorHandler.UnAuthorized("User already exists")
        }
        
        const hashPassword = await bcrypt.hash(password,12);

        const randomNumbers = Array.from({length: 6}, () =>
            Math.floor(Math.random() * 10)
         ).join(" ");    

         const time = Date.now() + 1000 * 60 * 3

         await AuthSchema.create({
            username,
            email,
            password: hashPassword,
            otp: randomNumbers,
            otpTime: time
         })

         await emailSender(randomNumbers, email)

         res.status(201).json({
            message: "Registered"
         })

    } catch (error) {
        next(error)
    }
};



const verify = async(req, res, next) => {
    try {
        const {email, otp} = req.body;

        const foundedUser = await AuthSchema.findOne({email})

        if(!foundedUser){
            throw CustomErrorHandler.UnAuthorized("User not found")
        }

        const time = Date.now()

        if(foundedUser.otpTime < time){
            throw CustomErrorHandler.BadRequest("Otp time expired")
        }


        if(foundedUser.otp !== otp){
            throw CustomErrorHandler.BadRequest("Wrong verification code")
        }
    } catch (error) {
        next(error)
    }
}


const resendOtp = async (req, res, next) => {
    try {
        const {email} = req.body

        const user = await AuthSchema.findOne({email})

        if(!user){
            throw CustomErrorHandler.UnAuthorized("User not found")
        }

        const randomNumbers = Array.from({length: 6}, () => Math.floor(Math.random() * 10)).join(" ");
        const time = Date.now() + 1000 * 60 * 3

        await AuthSchema.findByIdAndUpdate(user._id, {
            otp: randomNumbers,
            otpTime: time
        });

        await emailSender(randomNumbers, email);

        res.status(200).json({
            message: "Success"
        })
    } catch (error) {
        next(error)
    }
}


const logout = async(req, res, next) => {
    try {
        res.clearCookie("access_token");
        res.clearCookie("refresh_token")
    } catch (error) {
        next(error)
    }
}


const login = async(req, res, next) => {
    try {
        const {email, password} = req.body;

        const foundedUser = await AuthSchema.findOne({email})

        if(!foundedUser){
            throw CustomErrorHandler.UnAuthorized("User not found")
        }

        const compare = await bcrypt.compare(password, foundedUser.password)

        if(compare && foundedUser){
            const payload = {
                username: foundedUser.username,
                email: foundedUser.email,
                role: foundedUser.role,
                id: foundedUser._id
            }


            const access_token = accessToken(payload);
            const refresh_token = refreshToken(payload);


            res.cookie("access_token", access_token, {
                httpOnly: true,
                maxAge: 1000 * 60 *15,
            });
            res.cookie("refresh_token", refresh_token, {
                httpOnly: true,
                maxAge: 1000 * 60 * 15
            });

            res.status(200).json({
                message: "Success",
                access_token
            });
        }else{
            throw CustomErrorHandler.UnAuthorized("Invalid password")
        }
    } catch (error) {
        next(error)
    }
}






module.exports = {
    register,
    resendOtp,
    logout,
    login
}


