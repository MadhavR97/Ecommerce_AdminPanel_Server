const userSchema = require('../model/userSchema')
const cartSchema = require('../model/cartSchema')
const mailer = require('../middleware/mailer')
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs')

// Create Admin / User
module.exports.AddUser = async (req, res) => {
    try {
        const firstname = req.body.firstname ? req.body.firstname.trim() : '';
        const lastname = req.body.lastname ? req.body.lastname.trim() : '';
        const email = req.body.email ? req.body.email.trim().toLowerCase() : '';
        const password = req.body.password ? req.body.password.trim() : '';
        const role = req.body.role ? req.body.role.trim().toLowerCase() : 'user';

        if (!firstname || !lastname || !email || !password || !role) {
            return res.status(400).json({ message: 'All fields are required' });
        }

        if (role !== 'admin' && role !== 'user') {
            return res.status(400).json({ message: 'Please select a valid role' });
        }

        const existUser = await userSchema.findOne({ email });

        if (existUser) {
            return res.status(409).json({ message: 'User already exist' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const user = await userSchema.create({
            role,
            firstname,
            lastname,
            email,
            password: hashedPassword
        });

        return res.status(201).json({ message: 'User Created Successfully', user });
    }
    catch (error) {
        console.error("Error adding user:", error);
        return res.status(500).json({ message: 'Internal server error' });
    }
}

// Edit User
module.exports.EditUser = async (req, res) => {
    try {
        const { id } = req.params;

        const user = await userSchema.findById(id)

        if (user) {
            const updatedUser = await userSchema.findByIdAndUpdate(id, req.body, { new: true });
            res.status(200).json({ message: 'User updated successfully', updatedUser });
        }
    }
    catch (error) {
        console.error("Error editing user:", error);
    }
}

// Delete User
module.exports.DeleteUser = async (req, res) => {
    try {
        const { id } = req.params;
        const user = await userSchema.findByIdAndDelete(id);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Remove the deleted user's cart as well
        await cartSchema.deleteMany({ user: id });

        res.status(200).json({ message: 'User deleted successfully' });
    }
    catch (error) {
        console.error("Error deleting user:", error);
        res.status(500).json({ message: 'Internal server error' });
    }
}

// Login Admin / User
module.exports.LoginUser = async (req, res) => {
    try {
        const email = req.body.email ? req.body.email.trim().toLowerCase() : '';
        const password = req.body.password ? req.body.password.trim() : '';
        const selectedRole = req.body.role ? req.body.role.trim().toLowerCase() : '';

        if (!email || !password || !selectedRole) {
            return res.status(400).json({ message: 'Email, password, and role are required' });
        }

        // 1. Find user by email first
        const existUser = await userSchema.findOne({ email });

        if (!existUser) {
            return res.status(404).json({ message: 'User not exist' });
        }

        // 2. Check if the selected role matches the registered role
        const savedRole = existUser.role ? existUser.role.trim().toLowerCase() : '';
        if (savedRole && savedRole !== selectedRole) {
            const roleLabel = savedRole === 'admin'
                ? 'Admin'
                : savedRole === 'user'
                    ? 'User'
                    : existUser.role;
            return res.status(403).json({
                message: `This account is registered as ${roleLabel}. Please select the correct role.`
            });
        }

        // 3. Verify password
        const isMatch = await bcrypt.compare(password, existUser.password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Password is incorrect' });
        }

        const token = jwt.sign({ id: existUser._id }, process.env.JWT_SECRET, { expiresIn: '1d' });
        return res.status(200).json({ message: 'Login Successfully', existUser, token });
    }
    catch (error) {
        console.error("Error in LoginUser:", error);
        return res.status(500).json({ message: 'Internal server error' });
    }
}

// Get Admin / User
module.exports.GetUsers = async (req, res) => {
    try {
        const users = await userSchema.find({ role: 'user' });
        res.status(200).json({ users });
    }
    catch (error) {
        console.log(error);
    }
}

// Forgot Password
module.exports.ForgotPassword = async (req, res) => {
    try {
        const { email } = req.body;

        const user = await userSchema.findOne({ email });
        if (!user) {
            return res.status(404).json({ message: 'This email is not registered' });
        }

        const otp = Math.floor(100000 + Math.random() * 900000);

        user.resetOtp = otp;
        user.resetOtpExpiry = new Date(Date.now() + 60 * 1000);

        await user.save();

        await mailer.sendOTP(email, otp);

        return res.status(200).json({
            success: true,
            message: 'OTP sent to your email'
        });

    } catch (error) {
        console.error("Error in ForgotPassword:", error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

// OTP Varification
module.exports.verifyOTP = async (req, res) => {
    try {
        const { email, obj } = req.body;
        const userOtp = Object.values(obj).join('');
        const user = await userSchema.findOne({ email });

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        if (user.resetOtpExpiry < Date.now()) {
            return res.status(400).json({ message: 'OTP expired' });
        }

        if (user.resetOtp !== Number(userOtp)) {
            return res.status(400).json({ message: 'Invalid OTP' });
        }

        return res.status(200).json({
            success: true,
            message: 'OTP verified successfully'
        });
    }
    catch (error) {
        console.error("Error in verifyOTP:", error);
    }
}

// Reset Password
module.exports.resetPassword = async (req, res) => {
    try {
        const { password, email } = req.body
        const { newPassword, confirmPassword } = password

        const user = await userSchema.findOne({ email })

        if (user) {
            if (newPassword === confirmPassword) {
                const hassedPassword = await bcrypt.hash(newPassword, 10)
                user.password = hassedPassword
                user.resetOtp = null
                user.resetOtpExpiry = null

                await user.save()
                return res.status(200).json({ message: 'Password reset successfully' })
            }
            else {
                return res.status(500).json({ message: 'Password not matched' })
            }
        }
    }
    catch (error) {
        console.error("Error in resetPassword:", error);
    }
}