import { useCurrentProject } from './store/useStore';
import { ProjectList } from './ui/ProjectList';
import { ProjectView } from './ui/ProjectView';

export default function App() {
  const project = useCurrentProject();
  return project ? <ProjectView key={project.id} project={project} /> : <ProjectList />;
}
