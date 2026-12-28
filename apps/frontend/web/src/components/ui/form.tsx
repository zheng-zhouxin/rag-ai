import { Slot } from '@radix-ui/react-slot'
import { createContext, forwardRef, useContext, useId } from 'react'
import type { ControllerProps, FieldPath, FieldValues } from 'react-hook-form'
import { Controller, FormProvider, useFormContext } from 'react-hook-form'

import { cn } from '../../lib/utils'
import { Label } from './label'

/** 表单根节点：等价于 react-hook-form 的 FormProvider，需包裹整棵表单以向下共享 form 实例。 */
const Form = FormProvider

// 记录当前字段的 name，供 FormItem 内各子组件读取并查询校验状态

type FormFieldContextValue<
    TFieldValues extends FieldValues = FieldValues,
    TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
> = {
    name: TName
}

const FormFieldContext = createContext<FormFieldContextValue>({} as FormFieldContextValue)

/**
 * 绑定单个字段的 Controller：额外提供一层上下文，让 FormLabel、FormControl 等子组件
 * 能取到字段 name 并据此读取错误信息，无需手动传参。
 */
function FormField<TFieldValues extends FieldValues = FieldValues, TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>>({
    ...props
}: ControllerProps<TFieldValues, TName>) {
    return (
        <FormFieldContext.Provider value={{ name: props.name }}>
            <Controller {...props} />
        </FormFieldContext.Provider>
    )
}

/**
 * 汇总 FormField（字段名）与 FormItem（实例 id）两级上下文，派生出一组稳定的无障碍 id
 * 以及 fieldState（error、dirty、touched 等）。业务组件想读取字段状态时可自行调用。
 */
const useFormField = () => {
    const fieldContext = useContext(FormFieldContext)
    const itemContext = useContext(FormItemContext)
    const { getFieldState, formState } = useFormContext()
    const fieldState = getFieldState(fieldContext.name, formState)

    return {
        id: itemContext.id,
        name: fieldContext.name,
        formItemId: `${itemContext.id}-form-item`,
        formDescriptionId: `${itemContext.id}-form-item-description`,
        formMessageId: `${itemContext.id}-form-item-message`,
        ...fieldState,
    }
}

type FormItemContextValue = {
    id: string
}

// 由 FormItem 提供：基于 useId 生成稳定前缀，拼出 label / description / message 的 id
const FormItemContext = createContext<FormItemContextValue>({} as FormItemContextValue)

/** 字段容器：生成唯一 id 并向下提供，同时用 [&>*+*] 统一子元素之间的纵向间距。 */
const FormItem = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, ...props }, ref) => {
    const id = useId()

    return (
        <FormItemContext.Provider value={{ id }}>
            <div ref={ref} className={cn('[&>*+*]:mt-2', className)} {...props} />
        </FormItemContext.Provider>
    )
})
FormItem.displayName = 'FormItem'

/** 字段标签：校验失败时转为危险色，通过 htmlFor 自动关联 FormControl 注入的 id。 */
const FormLabel = forwardRef<HTMLLabelElement, React.ComponentPropsWithoutRef<typeof Label>>(({ className, ...props }, ref) => {
    const { error, formItemId } = useFormField()

    return <Label ref={ref} className={cn(error && 'text-destructive', className)} htmlFor={formItemId} {...props} />
})
FormLabel.displayName = 'FormLabel'

// 用 Slot 把 id 与 aria-* 直接注入到唯一子控件上，不产生额外 DOM 层级
const FormControl = forwardRef<HTMLElement, React.ComponentPropsWithoutRef<typeof Slot>>(({ ...props }, ref) => {
    const { error, formItemId, formDescriptionId, formMessageId } = useFormField()

    return (
        <Slot
            ref={ref}
            id={formItemId}
            aria-describedby={!error ? formDescriptionId : `${formDescriptionId} ${formMessageId}`}
            aria-invalid={Boolean(error)}
            {...props}
        />
    )
})
FormControl.displayName = 'FormControl'

/** 字段辅助说明：通过 aria-describedby 与输入控件关联，出错时错误信息会追加在同一描述中。 */
const FormDescription = forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(({ className, ...props }, ref) => {
    const { formDescriptionId } = useFormField()

    return <p ref={ref} id={formDescriptionId} className={cn('text-[0.8rem] text-muted-foreground', className)} {...props} />
})
FormDescription.displayName = 'FormDescription'

/**
 * 字段错误信息：优先展示当前字段的校验错误，其次渲染传入的 children；
 * 两者都为空时返回 null，避免占位元素撑开布局。
 */
const FormMessage = forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
    ({ className, children, ...props }, ref) => {
        const { error, formMessageId } = useFormField()
        const body = error ? String(error.message) : children

        if (!body) {
            return null
        }

        return (
            <p ref={ref} id={formMessageId} className={cn('text-[0.8rem] font-medium text-destructive', className)} {...props}>
                {body}
            </p>
        )
    }
)
FormMessage.displayName = 'FormMessage'

// Shadcn Form 的标准接口同时导出组件与字段 Hook。
// eslint-disable-next-line react-refresh/only-export-components
export { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage, useFormField }
