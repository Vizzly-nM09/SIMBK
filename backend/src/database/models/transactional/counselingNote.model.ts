import {
  type CreationOptional,
  DataTypes,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../../../config/database.js';

export class CounselingNote extends Model<
  InferAttributes<CounselingNote>,
  InferCreationAttributes<CounselingNote>
> {
  declare id: CreationOptional<string>;
  declare case_id: ForeignKey<string>;
  declare session_id: CreationOptional<ForeignKey<string> | null>;
  declare counselor_id: ForeignKey<string>;
  declare note_title: CreationOptional<string | null>;
  declare note_content: string;
  declare is_confidential: CreationOptional<boolean>;
  declare create_at: CreationOptional<Date>;
  declare update_at: CreationOptional<Date>;
  declare delete_at: CreationOptional<Date | null>;
}

CounselingNote.init(
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
    },
    case_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    session_id: {
      type: DataTypes.BIGINT,
      allowNull: true,
    },
    counselor_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    note_title: {
      type: DataTypes.STRING(200),
      allowNull: true,
    },
    note_content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    is_confidential: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    create_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    update_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    delete_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    sequelize,
    modelName: 'CounselingNote',
    tableName: 'counseling_notes',
    scopes: {
      publicOnly: {
        where: {
          is_confidential: false,
        },
      },
    },
  },
);
