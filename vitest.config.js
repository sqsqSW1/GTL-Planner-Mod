import {resolve} from 'node:path';
export default {resolve:{alias:{zustand:resolve('core/host.ts'),'@xyflow/react':resolve('core/host.ts')}},test:{include:['core/__tests__/**/*.test.ts'],fileParallelism:false,hookTimeout:30000}};
