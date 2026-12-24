import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { App } from '../src/App'

describe('App', () => {
    it('渲染产品名称', () => {
        render(<App />)

        expect(screen.getByRole('heading', { name: 'ZZX RAG AI' })).toBeInTheDocument()
    })
})
