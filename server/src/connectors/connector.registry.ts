import { Injectable } from '@nestjs/common';
import { ConnectorInfo } from './connector.interface';

/** What the Import screen shows on its Connectors tab. Unavailable ones are listed as "coming soon". */
@Injectable()
export class ConnectorRegistry {
    list(): ConnectorInfo[] {
        return [
            { id: 'json-file', labelKey: 'connectors.jsonFile', available: true },
            { id: 'excel', labelKey: 'connectors.excel', available: false },
            { id: 'csv', labelKey: 'connectors.csv', available: false },
            { id: 'rest-erp', labelKey: 'connectors.restErp', available: false },
        ];
    }
}
