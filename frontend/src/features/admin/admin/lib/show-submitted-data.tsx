import { toast } from 'sonner'

export function showSubmittedData(_data: unknown, title = 'Form submitted.') {
  toast.message(title.replace(/:$/, '.'))
}
