import { createRoot } from 'react-dom/client'
import TrainingApp from './training/TrainingApp'
import './styles.css'
import './training/training.css'

createRoot(document.getElementById('root')!).render(<TrainingApp />)
