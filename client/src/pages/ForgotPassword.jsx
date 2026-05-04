import { useState } from 'react'
import Button from '../components/Button'
import Card from '../components/Card'
import Container from '../layouts/Container'

const initialValues = {
  email: '',
}

function ForgotPassword() {
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState({})

  const validate = (formValues) => {
    const nextErrors = {}
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

    if (!formValues.email.trim()) {
      nextErrors.email = 'Email is required.'
    } else if (!emailRegex.test(formValues.email)) {
      nextErrors.email = 'Enter a valid email address.'
    }

    return nextErrors
  }

  const handleChange = (event) => {
    const { name, value } = event.target
    setValues((prev) => ({ ...prev, [name]: value }))
  }

  const handleBlur = () => {
    setErrors(validate(values))
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    setErrors(validate(values))
  }

  return (
    <section className="min-h-screen bg-brand-primary py-16 text-brand-background">
      <Container>
        <Card className="mx-auto w-full max-w-md border-brand-accent/30 bg-zinc-950 text-brand-background">
          <div className="space-y-2 text-center">
            <p className="text-xs font-semibold uppercase tracking-strong text-brand-accent">
              Halterofilia Barcelona
            </p>
            <h1 className="text-3xl">Forgot Password</h1>
          </div>

          <form className="mt-8 space-y-5" onSubmit={handleSubmit} noValidate>
            <label className="block space-y-2 text-sm font-medium uppercase tracking-strong">
              <span>Email</span>
              <input
                name="email"
                type="email"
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

            <Button variant="accent" className="w-full">
              Send Reset Link
            </Button>
          </form>
        </Card>
      </Container>
    </section>
  )
}

export default ForgotPassword
