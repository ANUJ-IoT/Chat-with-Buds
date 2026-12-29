import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { resetPassword, forgotPassword } from "../api";
import reset from "../assets/reset.png";

function ResetPassword() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Extract the token from the URL.
  const token = searchParams.get("token");

  // Store password form values.
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [email, setEmail] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!token) {
      alert("Invalid or missing reset token.");
      return;
    }

    if (password.length < 8) {
      alert("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      alert("Passwords do not match.");
      return;
    }

    try {
      const data = await resetPassword({ token, password });

      if (data.message === "Password reset successfully.") {
        alert(
          "Password reset successfully! Please log in with your new password.",
        );
        navigate("/");
      } else {
        alert(data.message);
      }
    } catch (error) {
      alert("Something went wrong. Please try again.");
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();

    if (!email.trim()) {
      alert("Please enter your email.");
      return;
    }

    try {
      const data = await forgotPassword({ email });

      alert(data.message);
    } catch (error) {
      alert("Something went wrong. Please try again.");
    }
  };

  return (
    <div
      className="w-full min-h-screen flex items-center justify-center bg-cover bg-no-repeat"
      style={{ backgroundImage: `url(${reset})` }}
    >
      <div className="w-full max-w-md bg-white p-8 rounded-xl shadow-md">
        {!token ? (
          <>
            <h1 className="text-2xl font-bold mb-2">Forgot Password</h1>

            <p className="text-gray-500 mb-6">
              Enter your registered email to receive a password reset link.
            </p>

            <form
              onSubmit={handleForgotPassword}
              className="flex flex-col gap-4"
            >
              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="border rounded-lg p-3 outline-none"
                required
              />

              <button
                type="submit"
                className="bg-black text-white rounded-lg p-3 cursor-pointer"
              >
                Send Reset Link
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-bold mb-2">Reset Password</h1>

            <p className="text-gray-500 mb-6">Enter your new password below.</p>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <input
                type="password"
                placeholder="New Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="border rounded-lg p-3 outline-none"
                required
              />

              <input
                type="password"
                placeholder="Confirm New Password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="border rounded-lg p-3 outline-none"
                required
              />

              <button
                type="submit"
                className="bg-black text-white rounded-lg p-3 cursor-pointer"
              >
                Reset Password
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

export default ResetPassword;
