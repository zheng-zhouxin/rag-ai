import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useLocation, useNavigate } from 'react-router-dom'

import { Button, Form, FormControl, FormField, FormItem, FormLabel, FormMessage, Input } from '../../components/ui'
import { useToast } from '../../hooks/use-toast'
import { saveAuthSession } from '../../lib/auth-session'
import { ApiRequestError } from '../../services/api'
import { login, register } from '../../services/auth'
import { TaiJi } from './TaiJi'
import { World } from './World'

type AuthFormValues = {
    username: string
    password: string
}

type AuthMode = 'login' | 'register'

function getSafeRedirect(search: string) {
    const redirect = new URLSearchParams(search).get('redirect')
    const isAuthRoute = redirect?.startsWith('/account/login')

    return redirect?.startsWith('/') && !redirect.startsWith('//') && !isAuthRoute ? redirect : '/knowledge-bases'
}

export function AuthPage() {
    const form = useForm<AuthFormValues>({
        defaultValues: {
            username: '',
            password: '',
        },
    })
    const location = useLocation()
    const navigate = useNavigate()
    const { toast } = useToast()
    const [inputType, setInputType] = useState<AuthMode>('login')
    const [isSubmitting, setIsSubmitting] = useState(false)

    const handleSubmit = async (values: AuthFormValues) => {
        const credentials = { username: values.username.trim(), password: values.password }
        setIsSubmitting(true)

        try {
            if (inputType === 'login') {
                const response = await login(credentials)
                saveAuthSession(response.data.access_token, response.data.user)
                toast({ variant: 'success', title: '登录成功' })
                navigate(getSafeRedirect(location.search), { replace: true })
                return
            }

            await register(credentials)
            toast({ title: '注册成功，请前往登录' })
            setInputType('login')
        } catch (error) {
            toast({
                variant: 'destructive',
                title: inputType === 'login' ? '登录失败' : '注册失败',
                description: error instanceof ApiRequestError ? error.message : '请稍后重试',
            })
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <div className="container relative h-screen w-full flex-row items-center justify-end grid max-w-none grid-cols-2 !min-w-[1300px]">
            <div className="relative h-full flex-col bg-muted p-10 text-white dark:border-r flex">
                <div className="relative z-20 flex items-center text-lg font-medium">
                    <svg
                        xmlns="http:www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="mr-2 h-6 w-6"
                    >
                        <path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3" />
                    </svg>
                    XXX公司
                </div>
                <div className="relative z-20 mt-auto">
                    <blockquote className="space-y-2">
                        <p className="text-4xl mb-8">&ldquo;让每一份知识都可检索，让每一次回答都有依据&rdquo;</p>
                    </blockquote>
                </div>
            </div>
            <TaiJi />
            <World yi="yin" />
            <World yi="yang" />
            <div className="lg:p-8">
                <div className="flex items-center justify-center">
                    <div className="mx-auto grid w-[350px] gap-6">
                        <div className="grid gap-2 text-center">
                            <h1 className="text-3xl font-bold mb-8">知识库</h1>
                        </div>
                        <Form {...form}>
                            <form onSubmit={form.handleSubmit(handleSubmit)}>
                                <FormField
                                    control={form.control}
                                    rules={{
                                        required: '请输入用户名',
                                        minLength: { value: 3, message: '用户名至少需要 3 个字符' },
                                    }}
                                    name="username"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>用户名</FormLabel>
                                            <FormControl>
                                                <Input {...field} placeholder="请输入用户名" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="password"
                                    rules={{
                                        required: '请输入密码',
                                        minLength: { value: 8, message: '密码至少需要 8 个字符' },
                                    }}
                                    render={({ field }) => (
                                        <FormItem className="mt-2">
                                            <FormLabel>密码</FormLabel>
                                            <FormControl>
                                                <Input {...field} type="password" placeholder="请输入密码" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                <Button type="submit" className="w-full mt-4" disabled={isSubmitting}>
                                    {inputType === 'login' ? '登录' : '注册'}
                                </Button>
                            </form>
                        </Form>
                        {inputType === 'login' ? (
                            <div className="text-center text-sm">
                                没有账号?{' '}
                                <Button
                                    variant="link"
                                    onClick={() => {
                                        form.clearErrors()
                                        setInputType('register')
                                    }}
                                >
                                    注册
                                </Button>
                            </div>
                        ) : (
                            <div className="text-center text-sm">
                                已有账号?{' '}
                                <Button
                                    variant="link"
                                    onClick={() => {
                                        form.clearErrors()
                                        setInputType('login')
                                    }}
                                >
                                    登录
                                </Button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}
