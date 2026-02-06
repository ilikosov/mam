import { FlowProducer } from 'bullmq';
import redis from './redis.js';

const flowProducer = new FlowProducer({ connection: redis });

const pipelineQueueName = 'video-pipeline';

const enqueueVideoPipeline = async ({ videoId, originalPath }) => {
  return flowProducer.add({
    name: 'generateStoryboard',
    queueName: pipelineQueueName,
    data: { videoId, originalPath },
    children: [
      {
        name: 'generateThumb',
        queueName: pipelineQueueName,
        data: { videoId, originalPath },
        children: [
          {
            name: 'generateProxy',
            queueName: pipelineQueueName,
            data: { videoId, originalPath },
            children: [
              {
                name: 'extractMetadata',
                queueName: pipelineQueueName,
                data: { videoId, originalPath }
              }
            ]
          }
        ]
      }
    ]
  });
};

export { enqueueVideoPipeline, pipelineQueueName };
