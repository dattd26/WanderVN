import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { authService } from '../../services/auth/authService';
import { AuthCardWrapper } from '../../components/auth/AuthCardWrapper';
import { PasswordStrengthBar } from '../../components/auth/PasswordStrengthBar';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const explicitRedirect = searchParams.get('redirect');
  const initialRoleParam = searchParams.get('role');
  const defaultRole = initialRoleParam === 'Partner' ? 'Partner' : 'Customer';

  // Xác định tab hiện tại dựa vào đường dẫn URL (/register hoặc /login)
  const isRegisterPath = location.pathname === '/register';
  const [activeTab, setActiveTab] = useState<'login' | 'register'>(isRegisterPath ? 'register' : 'login');

  // Đồng bộ tab khi URL thay đổi
  useEffect(() => {
    if (location.pathname === '/register') {
      setActiveTab('register');
    } else if (location.pathname === '/login') {
      setActiveTab('login');
    }
  }, [location.pathname]);

  const handleTabChange = (tab: 'login' | 'register') => {
    setActiveTab(tab);
    setErrors({});
    const searchStr = searchParams.toString();
    navigate(`/${tab}${searchStr ? `?${searchStr}` : ''}`);
  };

  // Trang đích mặc định sau khi đăng nhập dựa trên vai trò
  const getDefaultLandingByRole = (role: string): string => {
    switch (role) {
      case 'Admin':
        return '/admin/dashboard';
      case 'Partner':
        return '/partner/dashboard';
      default:
        return '/';
    }
  };

  // Shared / Login State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register State
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [role, setRole] = useState<'Customer' | 'Partner'>(defaultRole);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [registrationStep, setRegistrationStep] = useState(0); // 0 = idle, 1-4 = processing, 5 = success

  // General & Field Errors
  const [errors, setErrors] = useState<{
    email?: string;
    password?: string;
    fullName?: string;
    phoneNumber?: string;
    terms?: string;
    general?: string;
  }>({});

  const [isLoading, setIsLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Auto-dismiss toast
  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  // Validation form đăng nhập
  const validateLoginForm = () => {
    const tempErrors: typeof errors = {};
    if (!email) {
      tempErrors.email = 'Vui lòng nhập địa chỉ email.';
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      tempErrors.email = 'Vui lòng nhập đúng định dạng email (vd: traveler@wandervn.com).';
    }

    if (!password) {
      tempErrors.password = 'Vui lòng nhập mật khẩu.';
    } else if (password.length < 6) {
      tempErrors.password = 'Mật khẩu phải chứa ít nhất 6 ký tự.';
    }

    setErrors(tempErrors);
    return Object.keys(tempErrors).length === 0;
  };

  // Validation form đăng ký
  const validateRegisterForm = () => {
    const tempErrors: typeof errors = {};

    if (!fullName.trim()) {
      tempErrors.fullName = 'Họ và tên là bắt buộc.';
    } else if (fullName.trim().length < 2) {
      tempErrors.fullName = 'Họ và tên tối thiểu phải có 2 ký tự.';
    }

    if (!email) {
      tempErrors.email = 'Địa chỉ email là bắt buộc.';
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      tempErrors.email = 'Vui lòng nhập đúng định dạng email (vd: traveler@wandervn.com).';
    }

    if (!password) {
      tempErrors.password = 'Mật khẩu là bắt buộc.';
    } else if (password.length < 6) {
      tempErrors.password = 'Mật khẩu phải chứa ít nhất 6 ký tự.';
    }

    if (phoneNumber && !/^\+?[0-9]{9,15}$/.test(phoneNumber.trim())) {
      tempErrors.phoneNumber = 'Vui lòng nhập số điện thoại hợp lệ (vd: 0912345678).';
    }

    if (!agreeTerms) {
      tempErrors.terms = 'Bạn phải đồng ý với Điều khoản Dịch vụ và Chính sách Bảo mật.';
    }

    setErrors(tempErrors);
    return Object.keys(tempErrors).length === 0;
  };

  // Xử lý submit Đăng Nhập
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateLoginForm()) return;

    setIsLoading(true);
    setErrors({});

    try {
      const data = await authService.login({ email, password });

      localStorage.setItem('token', data.token);
      localStorage.setItem('role', data.role);
      localStorage.setItem('userEmail', email);

      try {
        const tokenPayload = JSON.parse(atob(data.token.split('.')[1]));
        const actualUserId = tokenPayload.nameid || tokenPayload.sub || tokenPayload.id;

        if (actualUserId) {
          localStorage.setItem('userId', actualUserId.toString());
        }
      } catch (error) {
        console.error("Lỗi giải mã token để lấy userId:", error);
      }

      setToastMessage('Chào mừng quay trở lại! Đang tải hành trình của bạn...');

      const target = explicitRedirect || getDefaultLandingByRole(data.role);

      setTimeout(() => {
        setIsLoading(false);
        navigate(target);
        window.location.reload();
      }, 1500);

    } catch (err) {
      const error = err as Error;
      setIsLoading(false);
      setErrors({
        general: error.message || 'Đăng nhập không thành công. Vui lòng kiểm tra lại email hoặc mật khẩu.'
      });
    }
  };

  // Chạy hiệu ứng stepper cho luồng đăng ký
  const runStaggeredSteps = (isMock: boolean = false) => {
    let step = 1;
    setRegistrationStep(1);

    const interval = setInterval(() => {
      step += 1;
      setRegistrationStep(step);

      if (step === 5) {
        clearInterval(interval);

        let msg = isMock ? 'Đăng ký thành công (Chế độ giả lập)! Chào mừng đến WanderVN.' : 'Đăng ký thành công! Chào mừng đến WanderVN.';
        if (role === 'Partner') {
          msg = 'Đăng ký thành công! Chúng tôi sẽ liên hệ với bạn sớm nhất để xác nhận thêm.';
        }

        setToastMessage(msg);

        setTimeout(() => {
          setRegistrationStep(0);
          handleTabChange('login');
        }, 3000);
      }
    }, 1000);
  };

  // Xử lý submit Đăng Ký
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateRegisterForm()) return;

    setErrors({});

    try {
      await authService.register({
        email,
        password,
        fullName,
        phoneNumber: phoneNumber || undefined,
        role
      });

      runStaggeredSteps(false);

    } catch (err) {
      const error = err as Error;
      console.warn('Backend API registration failed, falling back to simulation mode...', error);

      const isConnectionError = error.message?.includes('Failed to fetch') || error.message?.includes('Lỗi kết nối API');

      if (isConnectionError) {
        setToastMessage('Đang kết nối ở chế độ Giả lập do máy chủ Backend chưa khởi động...');
        runStaggeredSteps(true);
      } else {
        setErrors({
          general: error.message || 'Đăng ký không thành công. Vui lòng thử lại.'
        });
      }
    }
  };

  const handleForgotPassword = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!email || !/\S+@\S+\.\S+/.test(email)) {
      setErrors({ email: 'Vui lòng điền email hợp lệ bên dưới trước để nhận liên kết đặt lại mật khẩu.' });
      return;
    }
    setErrors({});
    setToastMessage(`Một liên kết đặt lại mật khẩu đã được gửi đến ${email}.`);
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col justify-between overflow-x-hidden select-none">

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 animate-fade-in bg-surface border border-secondary/35 shadow-[0_10px_30px_rgba(115,92,0,0.15)] px-6 py-4 flex items-center gap-3 rounded-md max-w-md w-[90%] md:w-auto">
          <span className="material-symbols-outlined text-secondary text-xl">compass_calibration</span>
          <p className="font-label-md text-xs text-on-surface-variant font-medium tracking-wide uppercase">{toastMessage}</p>
        </div>
      )}

      {/* Cinematic Background */}
      <div className="fixed inset-0 z-0">
        <img
          alt="Cinematic heritage hotel"
          className="w-full h-full object-cover select-none transform scale-105 filter brightness-[0.7]"
          src="https://res.cloudinary.com/dosvcaagy/image/upload/v1784692869/hue_jnmhtv.png"
        />
        <div className="absolute inset-0 bg-primary/20 mix-blend-multiply"></div>
        <div className="absolute inset-0 bg-gradient-to-r from-primary/50 via-transparent to-primary/30"></div>
      </div>

      {/* Spacing for navbar */}
      <div className="h-24 w-full"></div>

      {/* Primary Card Workspace */}
      <main className="relative z-10 flex-grow w-full flex items-center justify-center lg:justify-end px-margin-mobile py-8 md:py-16 md:px-margin-desktop lg:pr-36">

        <AuthCardWrapper
          title={activeTab === 'login' ? 'Đăng Nhập' : 'Đăng Ký Tài Khoản'}
          subtitle={
            activeTab === 'login'
              ? 'Đăng nhập để tiếp tục hành trình cùng WanderVN.'
              : role === 'Partner'
                ? 'Đăng ký tài khoản Đối tác để bắt đầu kinh doanh và đăng ký cơ sở lưu trú của bạn.'
                : 'Hãy bắt đầu chuyến phiêu lưu di sản của bạn bằng việc tạo tài khoản khách lữ hành.'
          }
          widthClass={activeTab === 'login' ? 'max-w-[440px]' : 'max-w-[470px]'}
          registrationStep={activeTab === 'register' ? registrationStep : 0}
        >
          {/* Auth Tab Switcher */}
          <div className="flex border-b border-outline-variant/30 mb-6 select-none">
            <button
              type="button"
              onClick={() => handleTabChange('login')}
              className={`flex-1 pb-3 text-xs font-semibold uppercase tracking-wider transition-all duration-300 border-b-2 -mb-[1px] ${
                activeTab === 'login'
                  ? 'border-secondary text-secondary font-bold'
                  : 'border-transparent text-on-surface-variant hover:text-primary'
              }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('register')}
              className={`flex-1 pb-3 text-xs font-semibold uppercase tracking-wider transition-all duration-300 border-b-2 -mb-[1px] ${
                activeTab === 'register'
                  ? 'border-secondary text-secondary font-bold'
                  : 'border-transparent text-on-surface-variant hover:text-primary'
              }`}
            >
              Đăng ký
            </button>
          </div>

          {errors.general && (
            <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 text-error text-xs font-caption rounded leading-relaxed animate-fade-in">
              {errors.general}
            </div>
          )}

          {activeTab === 'login' ? (
            /* ================= FORM ĐĂNG NHẬP ================= */
            <form onSubmit={handleLoginSubmit} className="flex flex-col gap-6" noValidate>
              {/* Email Address */}
              <div className="flex flex-col gap-1.5 group">
                <label
                  className={`font-label-md text-xs uppercase tracking-wider transition-colors duration-300 ${errors.email ? 'text-error' : 'text-on-surface-variant group-focus-within:text-secondary'}`}
                  htmlFor="login-email"
                >
                  Địa chỉ Email
                </label>
                <input
                  className={`bg-transparent border-b py-2 font-body-md text-sm focus:outline-none transition-colors placeholder:text-outline-variant/60 bg-surface-container-lowest/10
                    ${errors.email
                      ? 'border-error focus:border-error'
                      : 'border-outline-variant focus:border-secondary'
                    }`}
                  id="login-email"
                  name="email"
                  placeholder="email@example.com"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors({ ...errors, email: undefined });
                  }}
                />
                {errors.email && (
                  <span className="text-error font-caption text-xs mt-1 block tracking-tight">{errors.email}</span>
                )}
              </div>

              {/* Password */}
              <div className="flex flex-col gap-1.5 group">
                <div className="flex justify-between items-baseline select-none">
                  <label
                    className={`font-label-md text-xs uppercase tracking-wider transition-colors duration-300 ${errors.password ? 'text-error' : 'text-on-surface-variant group-focus-within:text-secondary'}`}
                    htmlFor="login-password"
                  >
                    Mật khẩu
                  </label>
                  <a
                    className="font-caption text-[11px] text-secondary hover:text-primary transition-colors uppercase tracking-wider"
                    href="#forgot-password"
                    onClick={handleForgotPassword}
                  >
                    Quên mật khẩu?
                  </a>
                </div>
                <input
                  className={`bg-transparent border-b py-2 font-body-md text-sm focus:outline-none transition-colors placeholder:text-outline-variant/60 bg-surface-container-lowest/10
                    ${errors.password
                      ? 'border-error focus:border-error'
                      : 'border-outline-variant focus:border-secondary'
                    }`}
                  id="login-password"
                  name="password"
                  placeholder="••••••••"
                  type="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors({ ...errors, password: undefined });
                  }}
                />
                {errors.password && (
                  <span className="text-error font-caption text-xs mt-1 block tracking-tight">{errors.password}</span>
                )}
              </div>

              {/* Actions */}
              <div className="flex flex-col gap-6 mt-4">
                <button
                  disabled={isLoading}
                  className="w-full bg-secondary-container text-on-secondary-container py-4 font-label-md text-xs uppercase tracking-[0.2em] shadow-md hover:opacity-90 active:scale-[0.99] transition-all flex justify-center items-center disabled:opacity-70 disabled:cursor-not-allowed select-none group"
                  type="submit"
                >
                  {isLoading ? (
                    <span className="flex items-center gap-2">
                      <svg className="animate-spin h-5 w-5 text-on-secondary-container" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Đang đăng nhập...
                    </span>
                  ) : (
                    <>
                      Đăng Nhập
                      <span className="material-symbols-outlined ml-2 text-[18px] transition-transform group-hover:translate-x-1">arrow_right_alt</span>
                    </>
                  )}
                </button>

                <div className="flex items-center justify-center gap-2 py-1 select-none">
                  <span className="font-body-md text-xs text-on-surface-variant opacity-75">Chưa có tài khoản?</span>
                  <button
                    type="button"
                    onClick={() => handleTabChange('register')}
                    className="font-label-md text-xs text-secondary border-b border-transparent hover:border-secondary transition-all font-semibold uppercase tracking-wider"
                  >
                    Đăng ký tài khoản
                  </button>
                </div>
              </div>
            </form>
          ) : (
            /* ================= FORM ĐĂNG KÝ ================= */
            <form onSubmit={handleRegisterSubmit} className="space-y-5" noValidate>
              {/* Vai trò đăng ký (Loại tài khoản) */}
              <div className="flex flex-col gap-2 select-none mb-6">
                <label className="font-label-md text-[10px] uppercase tracking-[0.2em] text-on-surface-variant/80">
                  Loại tài khoản
                </label>
                <div className="grid grid-cols-2 p-1 bg-surface-container-high/20 border border-outline-variant/35 rounded">
                  <button
                    type="button"
                    onClick={() => setRole('Customer')}
                    className={`py-2 text-[10px] font-semibold uppercase tracking-wider rounded transition-all duration-300 ${role === 'Customer'
                      ? 'bg-[#B59A5A] text-white shadow-sm'
                      : 'text-on-surface-variant hover:text-primary'
                      }`}
                  >
                    Lữ khách
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('Partner')}
                    className={`py-2 text-[10px] font-semibold uppercase tracking-wider rounded transition-all duration-300 ${role === 'Partner'
                      ? 'bg-[#B59A5A] text-white shadow-sm'
                      : 'text-on-surface-variant hover:text-primary'
                      }`}
                  >
                    Đối tác
                  </button>
                </div>
              </div>

              {/* Full Name */}
              <div className="relative group flex flex-col gap-1">
                <label
                  className={`block font-label-md text-xs uppercase tracking-wider transition-colors duration-300 ${errors.fullName ? 'text-error' : 'text-on-surface-variant group-focus-within:text-secondary'}`}
                  htmlFor="register-fullName"
                >
                  Họ và Tên
                </label>
                <input
                  className={`w-full bg-transparent border-b py-2 focus:outline-none focus:ring-0 transition-all placeholder:text-surface-variant/70 font-body-md text-sm bg-surface-container-lowest/10
                    ${errors.fullName
                      ? 'border-error focus:border-error'
                      : 'border-outline-variant focus:border-secondary'
                    }`}
                  id="register-fullName"
                  name="fullName"
                  placeholder="Nhập đầy đủ họ tên của bạn"
                  type="text"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (errors.fullName) setErrors({ ...errors, fullName: undefined });
                  }}
                />
                {errors.fullName && (
                  <span className="text-error font-caption text-xs mt-1 block tracking-tight">{errors.fullName}</span>
                )}
              </div>

              {/* Email Address */}
              <div className="relative group flex flex-col gap-1">
                <label
                  className={`block font-label-md text-xs uppercase tracking-wider transition-colors duration-300 ${errors.email ? 'text-error' : 'text-on-surface-variant group-focus-within:text-secondary'}`}
                  htmlFor="register-email"
                >
                  Địa chỉ Email
                </label>
                <input
                  className={`w-full bg-transparent border-b py-2 focus:outline-none focus:ring-0 transition-all placeholder:text-surface-variant/70 font-body-md text-sm bg-surface-container-lowest/10
                    ${errors.email
                      ? 'border-error focus:border-error'
                      : 'border-outline-variant focus:border-secondary'
                    }`}
                  id="register-email"
                  name="email"
                  placeholder="email@example.com"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors({ ...errors, email: undefined });
                  }}
                />
                {errors.email && (
                  <span className="text-error font-caption text-xs mt-1 block tracking-tight">{errors.email}</span>
                )}
              </div>

              {/* Phone Number */}
              <div className="relative group flex flex-col gap-1">
                <label
                  className={`block font-label-md text-xs uppercase tracking-wider transition-colors duration-300 ${errors.phoneNumber ? 'text-error' : 'text-on-surface-variant group-focus-within:text-secondary'}`}
                  htmlFor="register-phoneNumber"
                >
                  Số điện thoại
                </label>
                <input
                  className={`w-full bg-transparent border-b py-2 focus:outline-none focus:ring-0 transition-all placeholder:text-surface-variant/70 font-body-md text-sm bg-surface-container-lowest/10
                    ${errors.phoneNumber
                      ? 'border-error focus:border-error'
                      : 'border-outline-variant focus:border-secondary'
                    }`}
                  id="register-phoneNumber"
                  name="phoneNumber"
                  placeholder="vd: 0912345678"
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => {
                    setPhoneNumber(e.target.value);
                    if (errors.phoneNumber) setErrors({ ...errors, phoneNumber: undefined });
                  }}
                />
                {errors.phoneNumber && (
                  <span className="text-error font-caption text-xs mt-1 block tracking-tight">{errors.phoneNumber}</span>
                )}
              </div>

              {/* Password */}
              <div className="relative group flex flex-col gap-1">
                <label
                  className={`block font-label-md text-xs uppercase tracking-wider transition-colors duration-300 ${errors.password ? 'text-error' : 'text-on-surface-variant group-focus-within:text-secondary'}`}
                  htmlFor="register-password"
                >
                  Mật khẩu
                </label>
                <input
                  className={`w-full bg-transparent border-b py-2 focus:outline-none focus:ring-0 transition-all placeholder:text-surface-variant/70 font-body-md text-sm bg-surface-container-lowest/10
                    ${errors.password
                      ? 'border-error focus:border-error'
                      : 'border-outline-variant focus:border-secondary'
                    }`}
                  id="register-password"
                  name="password"
                  placeholder="Tạo một mật khẩu an toàn"
                  type="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors({ ...errors, password: undefined });
                  }}
                />

                {/* Password Strength Indicator */}
                <PasswordStrengthBar password={password} />

                {errors.password && (
                  <span className="text-error font-caption text-xs mt-1 block tracking-tight">{errors.password}</span>
                )}
              </div>

              {/* Terms of Service check */}
              <div className="flex flex-col pt-1">
                <div className="flex items-start gap-3">
                  <input
                    className={`mt-1 h-4 w-4 border-on-background/20 text-secondary focus:ring-secondary cursor-pointer transition-colors
                      ${errors.terms ? 'border-error focus:ring-error' : 'border-outline-variant'}`}
                    id="terms"
                    type="checkbox"
                    checked={agreeTerms}
                    onChange={(e) => {
                      setAgreeTerms(e.target.checked);
                      if (errors.terms) setErrors({ ...errors, terms: undefined });
                    }}
                  />
                  <label className="font-caption text-xs leading-relaxed text-on-surface-variant cursor-pointer select-none" htmlFor="terms">
                    Tôi đồng ý với <a className="underline hover:text-secondary transition-colors" href="#terms" onClick={(e) => e.preventDefault()}>Điều khoản Dịch vụ</a> và <a className="underline hover:text-secondary transition-colors" href="#privacy" onClick={(e) => e.preventDefault()}>Chính sách Bảo mật</a> của WanderVN.
                  </label>
                </div>
                {errors.terms && (
                  <span className="text-error font-caption text-xs mt-1 block tracking-tight">{errors.terms}</span>
                )}
              </div>

              {/* Submit Action */}
              <div className="pt-2">
                <button
                  className="w-full bg-secondary-container text-on-secondary-container py-4 font-label-md text-xs uppercase tracking-[0.2em] shadow-md hover:opacity-90 active:scale-[0.99] transition-all flex justify-center items-center select-none group"
                  type="submit"
                >
                  KHỞI TẠO TÀI KHOẢN
                  <span className="material-symbols-outlined ml-2 text-[18px] transition-transform group-hover:translate-x-1">arrow_right_alt</span>
                </button>
              </div>

              {/* Toggle to Sign In */}
              <div className="mt-4 text-center animate-fade-in select-none">
                <p className="font-body-md text-xs text-on-surface-variant">
                  Đã có tài khoản di sản?
                  <button
                    type="button"
                    onClick={() => handleTabChange('login')}
                    className="text-primary font-semibold hover:text-secondary transition-colors inline-flex items-center ml-1 border-b border-transparent hover:border-secondary py-0.5 uppercase tracking-wider"
                  >
                    Đăng nhập ngay
                  </button>
                </p>
              </div>
            </form>
          )}

          {/* Cinematic Quote */}
          <footer className="mt-8 pt-4 border-t border-outline-variant/30 select-none">
            <p className="font-caption text-xxs text-on-surface-variant leading-relaxed italic opacity-70 text-center uppercase tracking-widest">
              "Mỗi hành trình là một câu chuyện. Mỗi điểm đến là một dấu ấn."
            </p>
          </footer>
        </AuthCardWrapper>

      </main>

      {/* Decorative Information overlay panel */}
      <div className="relative z-10 w-full select-none mt-auto">
        <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-6 flex justify-between items-end">

          <div className="hidden lg:block">
            <div className="flex flex-col gap-2 text-surface-bright/70 max-w-sm">
              <span className="font-label-md text-[10px] uppercase tracking-[0.4em] text-secondary-fixed">
                Cố đô Huế cổ kính
              </span>
              <div className="w-12 h-[1px] bg-surface-bright/30"></div>
              <p className="font-caption text-xxs leading-relaxed text-surface-bright/60">
                Những công trình mang dấu ấn kiến trúc Pháp và di sản triều Nguyễn hòa quyện giữa lòng Cố đô Huế, tạo nên vẻ đẹp trầm mặc và thanh lịch vượt thời gian.
              </p>
            </div>
          </div>

          <div className="flex flex-col md:flex-row justify-between items-center gap-3 w-full lg:w-auto text-surface-bright/40 text-[10px] uppercase tracking-widest border-t border-white/5 pt-4 md:pt-0 md:border-none">
            <p className="text-center md:text-left">
              © {new Date().getFullYear()} WanderVN. Kết nối bạn với những điểm đến đáng nhớ.
            </p>
          </div>

        </div>
      </div>

    </div>
  );
};

export default LoginPage;
