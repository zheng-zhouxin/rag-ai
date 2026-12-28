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

/**
 * 登录与注册共用的表单取值结构，字段与后端认证接口一一对应。
 */
type AuthFormValues = {
    account: string
    email: string
    username: string
    password: string
}

/**
 * 表单当前所处的模式，决定提交到登录接口还是注册接口，以及按钮文案。
 */
type AuthMode = 'login' | 'register'

/**
 * 解析并校验 ?redirect= 参数，避免开放重定向：
 * 只接受站内绝对路径（单斜杠开头），并拒绝跳回登录页自身造成循环跳转。
 */
function getSafeRedirect(search: string) {
    const redirect = new URLSearchParams(search).get('redirect')
    const isAuthRoute = redirect?.startsWith('/account/login')

    return redirect?.startsWith('/') && !redirect.startsWith('//') && !isAuthRoute ? redirect : '/knowledge-bases'
}

/**
 * 认证页：复用同一套表单在登录与注册之间切换，登录成功后写入本地会话并跳转到目标页。
 */
export function AuthPage() {
    // 表单取值与校验规则统一交给 react-hook-form，提交时才读取当前值。
    const form = useForm<AuthFormValues>({
        defaultValues: {
            account: '',
            email: '',
            username: '',
            password: '',
        },
    })
    const location = useLocation()
    const navigate = useNavigate()
    const { toast } = useToast()
    // 当前模式：注册成功后自动切回登录，由用户用新账号登录一次。
    const [inputType, setInputType] = useState<AuthMode>('login')
    // 请求进行中时禁用提交按钮，避免重复提交同一份凭证。
    const [isSubmitting, setIsSubmitting] = useState(false)

    // 登录与注册共用同一套提交逻辑：登录即建立会话并跳转，注册只创建账号并发送验证邮件。
    const handleSubmit = async (values: AuthFormValues) => {
        // 账号与邮箱两端的空格属于误输入需剔除，密码必须原样提交。
        const email = values.email.trim()
        setIsSubmitting(true)

        try {
            if (inputType === 'login') {
                const response = await login({ account: values.account.trim(), password: values.password })
                // 会话写入本地存储，后续请求的鉴权头依赖这份数据。
                saveAuthSession(response.data.access_token, response.data.user)
                toast({ variant: 'success', title: '登录成功' })
                // replace 掉当前地址，用户后退时不会再回到登录页。
                navigate(getSafeRedirect(location.search), { replace: true })
                return
            }

            await register({ email, username: values.username.trim(), password: values.password })
            // 注册后必须先去邮箱点验证链接，因此不建立会话，而是切回登录态等待验证完成。
            toast({ title: '注册成功，请查收验证邮件后登录' })
            // 顺带把刚注册的邮箱填进账号框，切回登录时无需重复输入。
            form.setValue('account', email)
            setInputType('login')
        } catch (error) {
            // 优先展示后端返回的业务错误，非接口异常时用兜底文案。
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
            {/* 左侧品牌区：logo 与产品标语，只承担视觉展示 */}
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
            {/* 分栏中缝的太极与两侧粒子，属于纯装饰层，不接收任何交互 */}
            <TaiJi />
            <World yi="yin" />
            <World yi="yang" />
            {/* 右侧表单区：标题、字段、提交按钮与登录/注册切换入口 */}
            <div className="lg:p-8">
                <div className="flex items-center justify-center">
                    <div className="mx-auto grid w-[350px] gap-6">
                        <div className="grid gap-2 text-center">
                            <h1 className="text-3xl font-bold mb-8">知识库</h1>
                        </div>
                        <Form {...form}>
                            <form onSubmit={form.handleSubmit(handleSubmit)}>
                                {/* 登录只要一个账号框，邮箱或用户名都能登录 */}
                                {inputType === 'login' && (
                                    <FormField
                                        control={form.control}
                                        rules={{ required: '请输入邮箱或用户名' }}
                                        name="account"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>邮箱 / 用户名</FormLabel>
                                                <FormControl>
                                                    <Input {...field} placeholder="请输入邮箱或用户名" />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                )}
                                {/* 注册分别填写邮箱与用户名：邮箱用于验证与登录，用户名仅用于展示 */}
                                {inputType === 'register' && (
                                    <>
                                        <FormField
                                            control={form.control}
                                            rules={{
                                                required: '请输入邮箱',
                                                pattern: {
                                                    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                                                    message: '请输入有效的邮箱地址',
                                                },
                                            }}
                                            name="email"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>邮箱</FormLabel>
                                                    <FormControl>
                                                        <Input {...field} type="email" placeholder="请输入邮箱" />
                                                    </FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                        <FormField
                                            control={form.control}
                                            rules={{
                                                required: '请输入用户名',
                                                minLength: { value: 3, message: '用户名至少需要 3 个字符' },
                                            }}
                                            name="username"
                                            render={({ field }) => (
                                                <FormItem className="mt-2">
                                                    <FormLabel>用户名</FormLabel>
                                                    <FormControl>
                                                        <Input {...field} placeholder="请输入用户名" />
                                                    </FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                    </>
                                )}
                                {/* 密码：必填，且不短于 8 个字符，输入内容做遮蔽 */}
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

                                {/* 按钮文案与提交目标都跟随当前模式 */}
                                <Button type="submit" className="w-full mt-4" disabled={isSubmitting}>
                                    {inputType === 'login' ? '登录' : '注册'}
                                </Button>
                            </form>
                        </Form>
                        {/* 模式切换入口：切换前清空校验错误，避免上一次的提示残留 */}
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
