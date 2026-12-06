import { TrainTrack } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button, Empty } from '../components/ui'

export default function NotFound() {
  return (
    <div className="card">
      <Empty icon={<TrainTrack className="size-6" />} title="This platform doesn't exist" body="The page you were looking for has left the station." />
      <div className="pb-10 text-center">
        <Link to="/">
          <Button>Back to home</Button>
        </Link>
      </div>
    </div>
  )
}
