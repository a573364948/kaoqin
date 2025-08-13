'use client'

import { useState, useEffect } from 'react'

export default function TestAPIPage() {
  const [result, setResult] = useState<string>('Loading...')
  const [error, setError] = useState<string>('')

  useEffect(() => {
    const testAPI = async () => {
      try {
        console.log('Starting API test...')
        const response = await fetch('/api/timetable/trains?page=1&limit=5')
        console.log('Response status:', response.status)
        console.log('Response headers:', response.headers)
        
        if (response.ok) {
          const data = await response.json()
          console.log('Response data:', data)
          setResult(`Success! Got ${data.trains?.length || 0} trains`)
        } else {
          setError(`HTTP ${response.status}: ${response.statusText}`)
        }
      } catch (err) {
        console.error('API test error:', err)
        setError(`Error: ${err instanceof Error ? err.message : 'Unknown error'}`)
      }
    }

    testAPI()
  }, [])

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">API Test Page</h1>
      <div className="space-y-4">
        <div>
          <strong>Result:</strong> {result}
        </div>
        {error && (
          <div className="text-red-600">
            <strong>Error:</strong> {error}
          </div>
        )}
        <div className="mt-8">
          <h2 className="text-lg font-semibold">Instructions:</h2>
          <p>This page tests the API call that's failing in the main timetable page.</p>
          <p>Check the browser console for detailed logs.</p>
        </div>
      </div>
    </div>
  )
}
