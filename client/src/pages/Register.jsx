import { useState } from 'react'
import Button from '../components/Button'
import Card from '../components/Card'
import Container from '../layouts/Container'
import { ApiClientError, registerMember, setAccessToken } from '../lib/api'

const initialValues = {
  email: '',
  password: '',
  fullName: '',
}

function Register() {
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const validate = (formValues) => {
    const nextErrors = {}
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

    if (!formValues.email.trim()) {
      nextErrors.email = 'Email is required.'
    } else if (!emailRegex.test(formValues.email)) {
      nextErrors.email = 'Enter a valid email address.'
    }

    if (!formValues.password.trim()) {
      nextErrors.password = 'Password is required.'
    } else if (formValues.password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters.'
    }

    const name = typeof formValues.fullName === 'string' ? formValues.fullName.trim() : ''
    if (name.length > 200) {
      nextErrors.fullName = 'Keep your name under 200 characters.'
    }

    return nextErrors
  }

  const handleChange = (event) => {
    const { name, value } = event.target
    setValues((prev) => ({ ...prev, [name]: value }))
    setFormError('')
  }

  const handleBlur = () => {
    setErrors(validate(values))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const validation = validate(values)
    setErrors(validation)
    if (Object.keys(validation).length > 0) return

    setBusy(true)
    setFormError('')
    try {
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
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Unable to create account.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="min-h-screen bg-brand-primary py-16 text-brand-background">
      <Container>
        <Card className="mx-auto w-full max-w-md border-brand-accent/30 bg-zinc-950 text-brand-background">
          <div className="space-y-2 text-center">
            <p className="text-xs font-semibold uppercase tracking-strong text-brand-accent">
              Halterofilia Barcelona
            </p>
            <h1 className="text-3xl">Register</h1>
          </div>

          <form className="mt-8 space-y-5" onSubmit={handleSubmit} noValidate>
            {formError ? (
              <p className="rounded-md border border-red-400/35 bg-red-950/55 px-3 py-2 text-xs normal-case tracking-normal text-red-100">
                {formError}
              </p>
            ) : null}

            <label className="block space-y-2 text-sm font-medium uppercase tracking-strong">
              <span>Full name (optional)</span>
              <input
                name="fullName"
                autoComplete="name"
                value={values.fullName}
                onChange={handleChange}
                onBlur={handleBlur}
                className="w-full rounded-gym border border-white/20 bg-black/30 px-4 py-3 text-base text-white outline-none transition focus:border-brand-accent"
              />
              {errors.fullName ? (
                <span className="text-xs normal-case tracking-normal text-red-400">
                  {errors.fullName}
                </span>
              ) : null}
            </label>

            <label className="block space-y-2 text-sm font-medium uppercase tracking-strong">
              <span>Email</span>
              <input
                name="email"
                type="email"
                autoComplete="email"
                value={values.email}
                onChange={handleChange}
                onBlur={handleBlur}
                className="w-full rounded-gym border border-white/20 bg-black/30 px-4 py-3 text-base text-white outline-none transition focus:border-brand-accent"
                placeholder="athlete@email.com"
              />
              {errors.email ? (
                <span className="text-xs normal-case tracking-normal text-red-400">
                  {errors.email}
                </span>
              ) : null}
            </label>

            <label className="block space-y-2 text-sm font-medium uppercase tracking-strong">
              <span>Password</span>
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                value={values.password}
                onChange={handleChange}
                onBlur={handleBlur}
                className="w-full rounded-gym border border-white/20 bg-black/30 px-4 py-3 text-base text-white outline-none transition focus:border-brand-accent"
                placeholder="Minimum 8 characters"
              />
              {errors.password ? (
                <span className="text-xs normal-case tracking-normal text-red-400">
                  {errors.password}
                </span>
              ) : null}
            </label>

            <Button variant="accent" className="w-full" disabled={busy} aria-busy={busy}>
              {busy ? 'Creating…' : 'Create Account'}
            </Button>
          </form>
        </Card>
      </Container>
    </section>
  )
}

export default Register
