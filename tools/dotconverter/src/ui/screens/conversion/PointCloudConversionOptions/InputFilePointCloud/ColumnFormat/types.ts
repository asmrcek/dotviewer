
/**
 * Definition of a point attribute (for point clouds that aren't in LAS/LAZ or
 * some format like that, i.e. they're usually plain txt).
 */
export type PointAttributeDefinition =
  {
    letters: string[],
    required?: boolean,
  };

export type PointAttributesDefinitions =
  {
    [pointAttributeName: string]: PointAttributeDefinition
  };

/**
 * Object with results of the point attribute's validation process.
 */
export type PointAttributeValidationStatus =
  {
    /**
     * Contains fields (letters) of the attribute that are missing in
     * the column format (while some other fields of that same attribute
     * are specified). Examples:
     *
     * column format = "xyrgb"
     * -> PointAttributeValidationStatus.missingLetters for position
     * attribute will be ["z"], because z field is missing in the format (x and
     * y fields are specified).
     */
    missingLetters: string[],

    /**
     * Contains fields (letters) of the attribute that are specified multiple
     * times in the column format. Examples:
     *
     * column format = "xyzrbggbg"
     * -> PointAttributeValidationStatus.multipleLetters for color
     * attribute will be ["b", "g"], because b field is specified twice and g
     * field thrice in the format.
     */
    multipleLetters: string[],

    /**
     * Flag telling us whether the attribute is valid. Valid attribute is the
     * one that satisfies one of following conditions:
     *
     * 1) No field of attribute is present in format
     * 2) Each field of attribute is present in format (exactly once)
     */
    isValid: boolean,

    /**
     * Information message that will be displayed in the UI. For example, if
     * the .isValid is false, it will contain the reason why the validation for
     * the attribute failed.
     */
    infoMessage?: string,

    /**
     * Flag telling us whether the attribute is present in the column format.
     * Attribute is present if the format contains at least one of its fields.
     *
     * Examples:
     *
     * column format = "xyrgb"
     * -> PointAttributeValidationStatus.isPresent for position attribute will
     * be true, because x and y fields are in the format.
     *
     * -> PointAttributeValidationStatus.isPresent for normal attribute will
     * be false, because neither X, Y or Z are in the format.
     *
     * -> PointAttributeValidationStatus.isPresent for color attribute will
     * be true, because r, g and b fields are in the format.
     *
     * -> PointAttributeValidationStatus.isPresent for intensity attribute will
     * be false, because i field isn't in the format.
     */
    isPresent?: boolean,
  };

export type PointAttributesValidationStatus =
  {
    [pointAttributeName: string]: PointAttributeValidationStatus
  };
