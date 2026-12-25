import { useEffect, useRef, useState } from 'react';
import { User } from 'lucide-react';
import { Input } from '@/components/Input';
import { Button } from '@/components/ui/button';
import { ApiError, api, setTokens } from '@/lib/api';
import { getErrorMessage } from '@/lib/errors';
import type { SessionUser } from './authStorage';

interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  emailVerified?: boolean;
  user?: SessionUser;
}

export interface LoginResult {
  emailVerified: boolean;
  user: SessionUser | null;
}

interface LoginPageProps {
  onSuccess: (result: LoginResult) => void;
}

function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 409) return 'Email já cadastrado.';
    if (error.status === 401) return 'Email ou senha incorretos.';
  }
  return getErrorMessage(error, 'Erro ao processar requisição.');
}

export function LoginPage({ onSuccess }: LoginPageProps) {
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Release the preview blob whenever it is replaced or the page unmounts.
  useEffect(() => {
    return () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    };
  }, [avatarPreview]);

  function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      if (isRegister) {
        await api.post('/auth/register', { name, email, password });
      }

      const session = await api.post<AuthResponse>('/auth/login', { email, password });
      setTokens(session.accessToken, session.refreshToken);

      let user = session.user ?? null;
      if (isRegister && avatarFile) {
        try {
          await api.upload('/auth/avatar', avatarFile);
          user = await api.get<SessionUser>('/auth/me');
        } catch {
          // The account exists; a failed avatar upload must not block sign-in.
        }
      }

      onSuccess({ emailVerified: session.emailVerified ?? false, user });
    } catch (err) {
      setError(describeError(err));
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-background">
      <div className="w-full max-w-sm p-8 space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold tracking-tight">
            {isRegister ? 'Criar conta' : 'Entrar'}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isRegister
              ? 'Preencha os dados para criar sua conta'
              : 'Entre com suas credenciais'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <>
              <div className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="relative h-20 w-20 rounded-full overflow-hidden border-2 border-dashed border-muted-foreground/30 hover:border-muted-foreground/60 transition-colors"
                >
                  {avatarPreview ? (
                    <img src={avatarPreview} alt="Avatar" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-muted">
                      <User className="h-8 w-8 text-muted-foreground" />
                    </div>
                  )}
                </button>
                <span className="text-xs text-muted-foreground">Foto de perfil (opcional)</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
              </div>

              <Input
                label="Nome"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Seu nome"
                required
                minLength={2}
                maxLength={100}
                autoComplete="name"
              />
            </>
          )}

          <Input
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="seu@email.com"
            required
            autoComplete="email"
          />

          <Input
            label="Senha"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={isRegister ? 'Mínimo 8 caracteres' : '••••••••'}
            required
            minLength={isRegister ? 8 : 1}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
          />

          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}

          <Button
            type="submit"
            isLoading={isLoading}
            className="w-full"
          >
            {isRegister ? 'Criar conta' : 'Entrar'}
          </Button>
        </form>

        <div className="text-center">
          <button
            type="button"
            onClick={() => {
              setIsRegister(!isRegister);
              setError('');
            }}
            className="text-sm text-muted-foreground hover:text-foreground underline"
          >
            {isRegister
              ? 'Já tem conta? Entre aqui'
              : 'Não tem conta? Cadastre-se'}
          </button>
        </div>
      </div>
    </div>
  );
}
