/**
 * new-integration-wizard.tsx
 * Shell component that orchestrates the 3-step New Integration wizard.
 * Steps are defined in wizard-step-components.tsx.
 */
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { AppDef } from '@/data/app-catalog'
import {
  StepIndicator,
  StepChooseApp,
  StepConfigure,
  StepDone,
} from './wizard-step-components'

interface Props {
  onClose: () => void
  onScratch: () => void
}

export function NewIntegrationWizard({ onClose, onScratch }: Props) {
  const qc = useQueryClient()
  const [step, setStep] = useState(0)
  const [selectedApp, setSelectedApp] = useState<AppDef | null>(null)
  const [doneId, setDoneId] = useState<string | null>(null)

  const handleSelectApp = (app: AppDef) => {
    setSelectedApp(app)
    setStep(1)
  }

  const handleDone = (id: string) => {
    setDoneId(id)
    setStep(2)
    qc.invalidateQueries({ queryKey: ['integrations'] })
  }

  return (
    <div>
      <StepIndicator step={step} />
      {step === 0 && (
        <StepChooseApp onSelect={handleSelectApp} onScratch={onScratch} />
      )}
      {step === 1 && selectedApp && (
        <StepConfigure
          app={selectedApp}
          onDone={handleDone}
          onBack={() => setStep(0)}
        />
      )}
      {step === 2 && doneId && (
        <StepDone integrationId={doneId} onClose={onClose} />
      )}
    </div>
  )
}
