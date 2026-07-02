"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { UserPlus, Eye, EyeOff, Loader2, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useUserStore } from "@/store/userStore";
import { toast } from "@/store/toastStore";

export default function RegisterPage() {
  const router = useRouter();
  const { register, isLoading } = useUserStore();
  
  const [formData, setFormData] = useState({
    id: "",
    password: "",
    passwordConfirm: "",
    nickname: "",
    email: "",
    phone: "",
    bankName: "",
    accountNumber: "",
    accountHolder: "",
    referralCode: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [idChecked, setIdChecked] = useState<boolean | null>(null);

  const validateForm = () => {
    if (!formData.id || formData.id.length < 4) {
      setError("아이디는 4자 이상이어야 합니다.");
      return false;
    }
    if (!formData.password || formData.password.length < 6) {
      setError("비밀번호는 6자 이상이어야 합니다.");
      return false;
    }
    if (formData.password !== formData.passwordConfirm) {
      setError("비밀번호가 일치하지 않습니다.");
      return false;
    }
    if (!formData.nickname || formData.nickname.length < 2) {
      setError("닉네임은 2자 이상이어야 합니다.");
      return false;
    }
    if (!formData.email || !formData.email.includes("@")) {
      setError("올바른 이메일을 입력해주세요.");
      return false;
    }
    if (!formData.phone) {
      setError("전화번호를 입력해주세요.");
      return false;
    }
    // 추천인 코드 필수 검증
    if (!formData.referralCode || !formData.referralCode.trim()) {
      setError("추천인 코드는 필수입니다.");
      return false;
    }
    return true;
  };

  const checkIdDuplicate = async () => {
    if (!formData.id || formData.id.length < 4) {
      setError("아이디는 4자 이상이어야 합니다.");
      return;
    }
    
    try {
      const res = await fetch(`/api/auth/check-id?id=${formData.id}`);
      const data = await res.json();
      setIdChecked(data.available);
      if (!data.available) {
        setError("이미 사용 중인 아이디입니다.");
      } else {
        setError("");
      }
    } catch {
      setError("중복 확인에 실패했습니다.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!validateForm()) return;

    const result = await register({
      id: formData.id,
      password: formData.password,
      nickname: formData.nickname,
      email: formData.email,
      phone: formData.phone,
      bankName: formData.bankName,
      accountNumber: formData.accountNumber,
      accountHolder: formData.accountHolder,
      referralCode: formData.referralCode,
    });

    if (result.success) {
      toast.success("회원가입이 완료되었습니다! 로그인해 주세요.");
      router.push("/login");
    } else {
      setError(result.error || "회원가입에 실패했습니다.");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 cyber-grid-bg">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-1/3 left-1/4 w-96 h-96 bg-neon-cyan/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/3 right-1/4 w-96 h-96 bg-neon-magenta/10 rounded-full blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md relative z-10"
      >
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-neon-cyan to-neon-magenta flex items-center justify-center">
              <span className="text-2xl font-bold text-game-dark">B</span>
            </div>
            <span className="text-2xl font-display font-bold text-white">
              BINGO<span className="text-neon-cyan">BLITZ</span>
            </span>
          </Link>
        </div>

        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">회원가입</CardTitle>
            <CardDescription>새 계정을 만드세요</CardDescription>
          </CardHeader>
          
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* 추천인 코드 - 상단으로 이동하고 필수 표시 */}
              <div>
                <label className="block text-sm font-medium text-white/60 mb-2">
                  추천인 코드 <span className="text-neon-red">*</span>
                </label>
                <Input
                  type="text"
                  placeholder="추천인 코드를 입력하세요 (필수)"
                  value={formData.referralCode}
                  onChange={(e) => setFormData({ ...formData, referralCode: e.target.value.toUpperCase() })}
                  className="border-neon-cyan/50 focus:border-neon-cyan"
                />
                <p className="text-xs text-white/40 mt-1">총판 코드를 입력해주세요</p>
              </div>

              {/* 구분선 */}
              <div className="border-t border-white/10 pt-4 mt-4">
                <p className="text-sm text-white/40 mb-4">계정 정보</p>
              </div>

              {/* 아이디 */}
              <div>
                <label className="block text-sm font-medium text-white/60 mb-2">아이디</label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      type="text"
                      placeholder="4자 이상"
                      value={formData.id}
                      onChange={(e) => {
                        setFormData({ ...formData, id: e.target.value });
                        setIdChecked(null);
                      }}
                    />
                    {idChecked !== null && (
                      <span className={`absolute right-3 top-1/2 -translate-y-1/2 ${idChecked ? 'text-neon-green' : 'text-neon-red'}`}>
                        {idChecked ? <Check className="w-5 h-5" /> : <X className="w-5 h-5" />}
                      </span>
                    )}
                  </div>
                  <Button type="button" variant="outline" onClick={checkIdDuplicate}>
                    중복확인
                  </Button>
                </div>
              </div>

              {/* 비밀번호 */}
              <div>
                <label className="block text-sm font-medium text-white/60 mb-2">비밀번호</label>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder="6자 이상"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              {/* 비밀번호 확인 */}
              <div>
                <label className="block text-sm font-medium text-white/60 mb-2">비밀번호 확인</label>
                <Input
                  type="password"
                  placeholder="비밀번호 재입력"
                  value={formData.passwordConfirm}
                  onChange={(e) => setFormData({ ...formData, passwordConfirm: e.target.value })}
                />
              </div>

              {/* 닉네임 */}
              <div>
                <label className="block text-sm font-medium text-white/60 mb-2">닉네임</label>
                <Input
                  type="text"
                  placeholder="게임에서 사용할 닉네임"
                  value={formData.nickname}
                  onChange={(e) => setFormData({ ...formData, nickname: e.target.value })}
                />
              </div>

              {/* 이메일 */}
              <div>
                <label className="block text-sm font-medium text-white/60 mb-2">이메일</label>
                <Input
                  type="email"
                  placeholder="example@email.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </div>

              {/* 전화번호 */}
              <div>
                <label className="block text-sm font-medium text-white/60 mb-2">전화번호</label>
                <Input
                  type="tel"
                  placeholder="010-0000-0000"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </div>

              {/* 구분선 */}
              <div className="border-t border-white/10 pt-4 mt-4">
                <p className="text-sm text-white/40 mb-4">환전 계좌 정보 (선택)</p>
              </div>

              {/* 은행명 */}
              <div>
                <label className="block text-sm font-medium text-white/60 mb-2">은행명</label>
                <Input
                  type="text"
                  placeholder="예: 신한은행"
                  value={formData.bankName}
                  onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                />
              </div>

              {/* 계좌번호 */}
              <div>
                <label className="block text-sm font-medium text-white/60 mb-2">계좌번호</label>
                <Input
                  type="text"
                  placeholder="'-' 없이 입력"
                  value={formData.accountNumber}
                  onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
                />
              </div>

              {/* 예금주 */}
              <div>
                <label className="block text-sm font-medium text-white/60 mb-2">예금주</label>
                <Input
                  type="text"
                  placeholder="예금주명"
                  value={formData.accountHolder}
                  onChange={(e) => setFormData({ ...formData, accountHolder: e.target.value })}
                />
              </div>

              {error && (
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-sm text-neon-red text-center">
                  {error}
                </motion.p>
              )}

              <Button type="submit" variant="neonCyan" className="w-full" disabled={isLoading}>
                {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <><UserPlus className="w-5 h-5 mr-2" />회원가입</>}
              </Button>

              <p className="text-sm text-white/40 text-center">
                이미 계정이 있으신가요? <Link href="/login" className="text-neon-cyan hover:underline">로그인</Link>
              </p>
            </form>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
