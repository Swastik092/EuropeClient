import { useState } from 'react'
import Button from '../components/Button'
import Card from '../components/Card'
import Container from '../layouts/Container'
import { ApiClientError, loginMember, registerMember, setAccessToken } from '../lib/api'

const initialValues = {
  email: '',
  password: '',
  fullName: '',
}

function Login() {
  const [mode, setMode] = useState('login') // 'login' | 'register' | 'forgot_password'
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [successMsg, setSuccessMsg] = useState('')

  const switchMode = (newMode) => {
    setMode(newMode)
    setErrors({})
    setFormError('')
    setSuccessMsg('')
    setValues(initialValues)
  }

  const validate = (formValues) => {
    const nextErrors = {}
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

    if (!formValues.email.trim()) {
      nextErrors.email = 'Email is required.'
    } else if (!emailRegex.test(formValues.email)) {
      nextErrors.email = 'Enter a valid email address.'
    }

    if (mode === 'login' || mode === 'register') {
      if (!formValues.password.trim()) {
        nextErrors.password = 'Password is required.'
      } else if (mode === 'register' && formValues.password.length < 8) {
        nextErrors.password = 'Password must be at least 8 characters.'
      }
    }

    if (mode === 'register') {
      const name = typeof formValues.fullName === 'string' ? formValues.fullName.trim() : ''
      if (name.length > 200) {
        nextErrors.fullName = 'Keep your name under 200 characters.'
      }
    }

    return nextErrors
  }

  const handleChange = (event) => {
    const { name, value } = event.target
    setValues((prev) => ({ ...prev, [name]: value }))
    setFormError('')
    setSuccessMsg('')
  }

  const handleBlur = () => {
    setErrors(validate(values))
  }

  const handleLoginSubmit = async () => {
    const json = await loginMember({
      email: values.email.trim(),
      password: values.password,
    })
    const token = typeof json?.accessToken === 'string' ? json.accessToken : null
    if (!token) {
      setFormError('Login succeeded but no token was returned.')
      return
    }
    setAccessToken(token)
    // You may want to trigger a reload or callback here to update the App.jsx state
    window.location.reload()
  }

  const handleRegisterSubmit = async () => {
    const fullNameTrimmed = typeof values.fullName === 'string' ? values.fullName.trim() : ''
    const json = await registerMember({
      email: values.email.trim(),
      password: values.password,
      ...(fullNameTrimmed.length > 0 ? { fullName: fullNameTrimmed } : {}),
    })
    const token = typeof json?.accessToken === 'string' ? json.accessToken : null
    if (!token) {
      setFormError('Registration succeeded but no token was returned.')
      return
    }
    setAccessToken(token)
    window.location.reload()
  }

  const handleForgotSubmit = async () => {
    // We don't have a backend endpoint for forgot password, so we simulate success for UI purposes.
    // In reality, this would hit the API and trigger an email.
    await new Promise((resolve) => setTimeout(resolve, 800))
    setSuccessMsg('If an account exists for this email, you will receive a reset link shortly.')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const validation = validate(values)
    setErrors(validation)
    if (Object.keys(validation).length > 0) return

    setBusy(true)
    setFormError('')
    setSuccessMsg('')

    try {
      if (mode === 'login') await handleLoginSubmit()
      else if (mode === 'register') await handleRegisterSubmit()
      else if (mode === 'forgot_password') await handleForgotSubmit()
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'An error occurred.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="min-h-screen bg-brand-primary py-16 text-brand-background flex items-center justify-center">
      <Container>
        <Card className="mx-auto w-full max-w-md border-brand-accent/30 bg-zinc-950 text-brand-background shadow-2xl">
          <div className="space-y-2 text-center">
            <p className="text-xs font-semibold uppercase tracking-strong text-brand-accent">
              Halterofilia Barcelona
            </p>
            <h1 className="text-3xl">
              {mode === 'login' && 'Member Login'}
              {mode === 'register' && 'Create Account'}
              {mode === 'forgot_password' && 'Reset Password'}
            </h1>
          </div>

          <form className="mt-8 space-y-5" onSubmit={handleSubmit} noValidate>
            {formError ? (
              <p className="rounded-md border border-red-400/35 bg-red-950/55 px-3 py-2 text-xs normal-case tracking-normal text-red-100">
                {formError}
              </p>
            ) : null}

            {successMsg ? (
              <p className="rounded-md border border-green-400/35 bg-green-950/55 px-3 py-2 text-xs normal-case tracking-normal text-green-100">
                {successMsg}
              </p>
            ) : null}

            {mode === 'register' && (
              <label className="block space-y-2 text-sm font-medium uppercase tracking-strong">
                <span>Full name (optional)</span>
                <input
                  name="fullName"
                  autoComplete="name"
                  value={values.fullName}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  className="w-full rounded-gym border border-white/20 bg-black/30 px-4 py-3 text-base text-white outline-none transition focus:border-brand-accent focus:bg-black/50"
                  placeholder="John Doe"
                />
                {errors.fullName && (
                  <span className="text-xs normal-case tracking-normal text-red-400">
                    {errors.fullName}
                  </span>
                )}
              </label>
            )}

            <label className="block space-y-2 text-sm font-medium uppercase tracking-strong">
              <span>Email</span>
              <input
                name="email"
                autoComplete="email"
                value={values.email}
                onChange={handleChange}
                onBlur={handleBlur}
                className="w-full rounded-gym border border-white/20 bg-black/30 px-4 py-3 text-base text-white outline-none transition focus:border-brand-accent focus:bg-black/50"
                placeholder="athlete@email.com"
              />
              {errors.email && (
                <span className="text-xs normal-case tracking-normal text-red-400">
                  {errors.email}
                </span>
              )}
            </label>

            {(mode === 'login' || mode === 'register') && (
              <label className="block space-y-2 text-sm font-medium uppercase tracking-strong">
                <span>Password</span>
                <input
                  name="password"
                  type="password"
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  value={values.password}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  className="w-full rounded-gym border border-white/20 bg-black/30 px-4 py-3 text-base text-white outline-none transition focus:border-brand-accent focus:bg-black/50"
                  placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
                />
                {errors.password && (
                  <span className="text-xs normal-case tracking-normal text-red-400">
                    {errors.password}
                  </span>
                )}
              </label>
            )}

            <div className="pt-2">
              <Button variant="accent" className="w-full py-3" disabled={busy} aria-busy={busy}>
                {busy && mode === 'login' && 'Signing in...'}
                {busy && mode === 'register' && 'Creating...'}
                {busy && mode === 'forgot_password' && 'Sending...'}
                {!busy && mode === 'login' && 'Sign In'}
                {!busy && mode === 'register' && 'Register'}
                {!busy && mode === 'forgot_password' && 'Send Reset Link'}
              </Button>
            </div>

            <div className="mt-6 flex flex-col space-y-3 text-center text-xs text-white/60">
              {mode === 'login' && (
                <>
                  <button
                    type="button"
                    onClick={() => switchMode('forgot_password')}
                    className="hover:text-brand-accent transition-colors underline decoration-white/20 hover:decoration-brand-accent/50 underline-offset-4"
                  >
                    Forgot your password?
                  </button>
                  <p>
                    Don't have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className="font-bold text-white hover:text-brand-accent transition-colors uppercase tracking-strong ml-1"
                    >
                      Sign Up
                    </button>
                  </p>
                </>
              )}
              {mode === 'register' && (
                <p>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-bold text-white hover:text-brand-accent transition-colors uppercase tracking-strong ml-1"
                  >
                    Sign In
                  </button>
                </p>
              )}
              {mode === 'forgot_password' && (
                <p>
                  Remember your password?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-bold text-white hover:text-brand-accent transition-colors uppercase tracking-strong ml-1"
                  >
                    Back to Login
                  </button>
                </p>
              )}
            </div>
          </form>
        </Card>
      </Container>
    </section>
  )
}

export default Login
