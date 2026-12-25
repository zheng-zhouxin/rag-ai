import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useLocation, useNavigate } from 'react-router-dom'

import { Button, Form, FormControl, FormField, FormItem, FormLabel, Input } from '../../components/ui'
import { useToast } from '../../hooks/use-toast'
import { TaiJi } from './TaiJi'
import { World } from './World'

type AuthFormValues = {
    username: string
    password: string
}

type AuthMode = 'login' | 'register'

function getSafeRedirect(search: string) {
    const redirect = new URLSearchParams(search).get('redirect')
    const isAuthRoute = redirect === '/account/login'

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

    const handleSubmit = (values: AuthFormValues) => {
        if (inputType === 'login') {
            toast({ variant: 'success', title: '登录成功' })
            localStorage.setItem('token', 'mock-token')
            localStorage.setItem('username', values.username)
            navigate(getSafeRedirect(location.search), { replace: true })
            return
        }

        // 第一版注册仅保留本地演示流程，反馈后回到 Docs 的登录状态。
        void values
        toast({ title: '注册成功，请前往登录' })
        setInputType('login')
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
                    知识库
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
                                    rules={{ required: '请输入用户名' }}
                                    name="username"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>用户名</FormLabel>
                                            <FormControl>
                                                <Input {...field} placeholder="请输入用户名" />
                                            </FormControl>
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="password"
                                    render={({ field }) => (
                                        <FormItem className="mt-2">
                                            <FormLabel>密码</FormLabel>
                                            <FormControl>
                                                <Input {...field} type="password" placeholder="请输入密码" />
                                            </FormControl>
                                        </FormItem>
                                    )}
                                />

                                <Button type="submit" className="w-full mt-4">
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
