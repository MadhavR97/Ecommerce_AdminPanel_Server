const axios = require("axios");

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;

module.exports.AiAssistant = async (req, res) => {
    try {
        const { message, model } = req.body;

        if (!message) {
            return res.status(400).json({
                success: false,
                error: "Message is required"
            })
        }

        const response = await axios.post(`https://openrouter.ai/api/v1/chat/completions`, {
            model,
            messages: [
                {
                    role: "user",
                    content: message
                }
            ],
        },
            {
                headers: {
                    Authorization: `Bearer ${OPENROUTER_API_KEY}`,
                    "Content-Type": "application/json"
                }
            }
        );

        const aiReply = response.data.choices[0].message.content;

        res.status(200).json({
            success: true,
            reply: aiReply
        })
    } catch (error) {
        const status = error.response?.status;
        const apiError = error.response?.data?.error;

        console.error("Error in AiAssistant:", apiError || error.message);

        if (status === 429) {
            return res.status(429).json({
                code: "AI_RATE_LIMIT",
                reply: "⏳ Free AI usage limit reached! Please try again later."
            });
        }

        if (status === 402) {
            return res.status(402).json({
                code: "AI_CREDITS_REQUIRED",
                reply: "Your OpenRouter account needs credits for this request."
            });
        }

        if (status === 503) {
            return res.status(503).json({
                code: "AI_UNAVAILABLE",
                reply: "AI is temporarily busy. Please try again shortly."
            });
        }

        return res.status(500).json({
            code: "AI_ERROR",
            reply: "Something went wrong with AI. Please try again."
        });
    }
};
